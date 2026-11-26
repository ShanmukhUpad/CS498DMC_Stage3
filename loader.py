import os
from dotenv import load_dotenv
from pymongo import MongoClient, UpdateOne
from transform import stream_cleaned_tweets

load_dotenv()

client = MongoClient(os.getenv("MONGO_URI"))
db = client["twitter"]
collection = db["tweets"]

BATCH_SIZE = 10000

batch = []
total_inserted = 0
total_processed = 0

for doc in stream_cleaned_tweets():
    batch.append(
        UpdateOne(
            {"_id": doc["_id"]},
            {"$setOnInsert": doc},
            upsert=True
        )
    )

    total_processed += 1

    if len(batch) >= BATCH_SIZE:
        res = collection.bulk_write(batch)
        total_inserted += res.upserted_count
        batch.clear()

        print(f"Inserted {total_inserted:,} unique tweets")

if batch:
    res = collection.bulk_write(batch)
    total_inserted += res.upserted_count
    batch.clear()

    print(f"Inserted {total_inserted:,} unique tweets")

print(f"Processed: {total_processed:,}")
print(f"Inserted: {total_inserted:,}")

client.close()