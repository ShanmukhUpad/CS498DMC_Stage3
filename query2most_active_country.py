# 2) Which country posted the most tweets?

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
tweets = client["twitter"]["tweets"]


def run():
    # Count tweets per country, only geotagged tweets have one (country index)
    counts = {}
    for tweet in tweets.find({"country": {"$ne": None}}, {"country": 1}):
        counts[tweet["country"]] = counts.get(tweet["country"], 0) + 1

    # Country with the highest count
    best = None
    for country in counts:
        if best is None or counts[country] > counts[best]:
            best = country

    return [{"country": best, "tweetCount": counts[best]}]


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
# Tweet count: 9678
