# 3) Which user has posted the most tweets?

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
collection = client["twitter"]["tweets"]

pipeline = [
    # First group tweets by user ID
    {
        # Pseudocode portion:
        # for each tweet t in tweets
        #   user ← t.user.id
        #   counts[user] ← counts[user] + 1
        #   user[user] ← (t.user.name, t.user.screenName)
        "$group": {
            "_id": "$user.id",
            "name": {"$first": "$user.name"},
            "screenName": {"$first": "$user.screenName"},
            "tweetCount": {"$sum": 1}
        }
    },

    # Pseudocode portion:
    # best ← null
    #  for each user in counts
    #       if best = null or counts[user] > counts[best]
    #            best ← user
    #  return users[best], counts[best]

    # Then Sort by tweet count, highest first and return the most active user
    {"$sort": {"tweetCount": -1}},
    {"$limit": 1}
]

def run():
    return list(collection.aggregate(
        pipeline,
        allowDiskUse=True
    ))


if __name__ == "__main__":
    try:
        for user in run():
            print("Most active user:")
            print("Name:", user["name"])
            print("Screen name:", user["screenName"])
            print("Tweet count:", user["tweetCount"])
    finally:
        client.close()

# Output:
# Most active user:
# Name: 🇨🇿🇪🇪🇫🇮🇫🇷🇮🇱🇲🇩🇳🇴🇷🇴🇨🇾🇧🇬🇩🇰
# Screen name: Hannah_DeForest
# Tweet count: 326