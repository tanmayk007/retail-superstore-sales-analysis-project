"""
generate_data_sql.py
--------------------
Reads orders.csv, people.csv and returns.csv (original Superstore data) and
writes data.sql: INSERT statements for every table created in schema.sql.

HOW TO RUN IN GOOGLE COLAB
  1. Upload orders.csv, people.csv, returns.csv in the Files panel (left side).
  2. Paste this whole file into one cell and run it.
  3. Download data.sql from the Files panel and save it as sql/data.sql.
"""
import os
import pandas as pd

# ---- 1. find the CSV files (Colab: current folder, local: data/raw) ----
SRC = next((f for f in (".", "data/raw", "../data/raw") if os.path.exists(f + "/orders.csv")), None)
if SRC is None:
    raise FileNotFoundError("orders.csv not found. Upload the 3 CSV files first.")
OUT = "sql/data.sql" if os.path.isdir("sql") else "data.sql"

orders = pd.read_csv(SRC + "/orders.csv", dtype=str)    # dtype=str keeps text exactly as in the file
people = pd.read_csv(SRC + "/people.csv", dtype=str)
returns = pd.read_csv(SRC + "/returns.csv", dtype=str)


# ---- 2. helpers ----
def q(value):
    """Python value -> SQL text (NULL for missing, quotes escaped)."""
    if pd.isna(value):
        return "NULL"
    return "'" + str(value).replace("\\", "\\\\").replace("'", "''") + "'"


def num(value):
    """Number kept as plain text, e.g. 41.9136"""
    return str(value)


def to_date(text):
    """m/d/yyyy -> yyyy-mm-dd (the format MySQL needs)."""
    return pd.to_datetime(text, format="%m/%d/%Y").strftime("%Y-%m-%d")


lines = []


def write_inserts(table, columns, rows, batch=500):
    """Add INSERT statements (500 rows each) for one table. rows = list of lists of SQL text."""
    lines.append(f"-- {table}: {len(rows)} rows")
    for i in range(0, len(rows), batch):
        values = ",\n".join("  (" + ", ".join(r) + ")" for r in rows[i:i + batch])
        lines.append(f"INSERT INTO {table} ({', '.join(columns)}) VALUES\n{values};")
    lines.append("")


# ---- 3. prepare the columns we need ----
# Postal codes: restore the leading zero (e.g. 6830 -> 06830); keep missing ones as NULL.
orders["postal"] = orders["Postal Code"].str.strip().str.zfill(5)

# ---- 4. build each table, parents before children ----
# regions  (from people.csv)
regions = people.drop_duplicates("Region")
write_inserts("regions", ["region_name", "manager_name"],
              [[q(r["Region"]), q(r["Person"])] for r in regions.to_dict("records")])

# states
states = orders[["State", "Region"]].drop_duplicates().sort_values("State")
write_inserts("states", ["state_name", "region_name"],
              [[q(r["State"]), q(r["Region"])] for r in states.to_dict("records")])

# locations: one row per distinct (city, state, postal code); id numbers added here
loc = orders[["City", "State", "postal", "Country"]].drop_duplicates()
loc = loc.sort_values(["State", "City", "postal"], na_position="first").reset_index(drop=True)
loc["location_id"] = loc.index + 1
write_inserts("locations", ["location_id", "city", "state_name", "postal_code", "country"],
              [[num(r["location_id"]), q(r["City"]), q(r["State"]), q(r["postal"]), q(r["Country"])]
               for r in loc.to_dict("records")])
# give every order the id of its location (missing postal codes are matched as "NONE")
key =orders["City"] + "|" + orders["State"] + "|" + orders["postal"].fillna("NONE") + "|" + orders["Country"]
loc_lookup = dict(zip(loc["City"] + "|" + loc["State"] + "|" + loc["postal"].fillna("NONE") + "|" + loc["Country"],
                      loc["location_id"]))
orders["location_id"] = key.map(loc_lookup)
assert orders["location_id"].notna().all(), "an order has no matching location"

# customers
cust = orders.drop_duplicates("Customer ID").sort_values("Customer ID")
write_inserts("customers", ["customer_id", "customer_name", "segment"],
              [[q(r["Customer ID"]), q(r["Customer Name"]), q(r["Segment"])] for r in cust.to_dict("records")])

# sub_categories (each sub-category belongs to one category)
sub = orders[["Sub-Category", "Category"]].drop_duplicates().sort_values(["Category", "Sub-Category"])
sub = sub.reset_index(drop=True)
sub["sub_category_id"] = sub.index + 1
write_inserts("sub_categories", ["sub_category_id", "sub_category_name", "category_name"],
              [[num(r["sub_category_id"]), q(r["Sub-Category"]), q(r["Category"])] for r in sub.to_dict("records")])

# products. CLEANING RULE: 32 Product IDs appear with more than one name in the file;
# we keep the name used most often for that Product ID (the first one if there is a tie).
counts = orders.groupby(["Product ID", "Product Name"], sort=False).size().reset_index(name="n")
best = counts.sort_values("n", ascending=False, kind="stable").drop_duplicates("Product ID")
prod = orders.drop_duplicates("Product ID")[["Product ID", "Sub-Category"]]
prod = prod.merge(best[["Product ID", "Product Name"]], on="Product ID")
prod = prod.merge(sub[["Sub-Category", "sub_category_id"]], on="Sub-Category").sort_values("Product ID")
write_inserts("products", ["product_id", "product_name", "sub_category_id"],
              [[q(r["Product ID"]), q(r["Product Name"]), num(r["sub_category_id"])] for r in prod.to_dict("records")])

# orders: one row per Order ID
ordr = orders.drop_duplicates("Order ID").sort_values("Order ID")
write_inserts("orders", ["order_id", "order_date", "ship_date", "ship_mode", "customer_id", "location_id"],
              [[q(r["Order ID"]), q(to_date(r["Order Date"])), q(to_date(r["Ship Date"])), q(r["Ship Mode"]),
                q(r["Customer ID"]), num(r["location_id"])] for r in ordr.to_dict("records")])

# order_items: one row per line in orders.csv (Row ID is the key)
items = orders.assign(rid=orders["Row ID"].astype(int)).sort_values("rid")
write_inserts("order_items", ["order_item_id", "order_id", "product_id", "quantity", "sales", "discount", "profit"],
              [[num(r["Row ID"]), q(r["Order ID"]), q(r["Product ID"]), num(r["Quantity"]),
                num(r["Sales"]), num(r["Discount"]), num(r["Profit"])] for r in items.to_dict("records")])

# order_returns: returns.csv repeats rows, so keep each Order ID once
ret = returns.drop_duplicates("Order ID").sort_values("Order ID")
write_inserts("order_returns", ["order_id", "returned"],
              [[q(r["Order ID"]), q(r["Returned"])] for r in ret.to_dict("records")])

# ---- 5. save ----
with open(OUT, "w", encoding="utf-8") as f:
    f.write("-- data.sql: generated by scripts/generate_data_sql.py from the Superstore CSV files\n")
    f.write("USE retail_sales;\nSET NAMES utf8mb4;\n\n")
    f.write("\n".join(lines))

print("Created", OUT)
print({"regions": len(regions), "states": len(states), "locations": len(loc), "customers": len(cust),
       "sub_categories": len(sub), "products": len(prod), "orders": len(ordr),
       "order_items": len(items), "order_returns": len(ret)})
