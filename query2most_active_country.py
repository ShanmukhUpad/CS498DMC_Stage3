# 2. Which country posted the most tweets?

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
tweets = client["twitter"]["tweets"]


def run():
    # Count tweets per country code, name each country by its most used name, keep the top one
    return list(tweets.aggregate([
        {"$match": {"countryCode": {"$nin": [None, ""]}}},
        {"$group": {"_id": {"code": "$countryCode", "name": "$country"}, "tweetCount": {"$sum": 1}}},
        {"$sort": {"tweetCount": -1}},
        {"$group": {"_id": "$_id.code", "country": {"$first": "$_id.name"}, "tweetCount": {"$sum": "$tweetCount"}}},
        {"$sort": {"tweetCount": -1}},
        {"$limit": 1},
    ]))


if __name__ == "__main__":
    try:
        for country in run():
            print("Most active country:")
            print("Country:", country["country"])
            print("Tweet count:", country["tweetCount"])
    finally:
        client.close()

# Output:
# Most active country:
# Country: United Kingdom
# Tweet count: 9861
