# (4) (Trending) How many tweets are associated with each hashtag? 
# (For a tweet with multiple hashtags, count it for each.) Give the hashtag and count 
# for the top 100 counts.

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
collection = client["twitter"]["tweets"]

pipeline = [
    # Pseudocode portion:
    # counts ← empty map // hashtag → number of tweets
    # for each tweet t in tweets
    #     seen ← empty set // to avoid duplicate hashtags in one tweet
    #     for each hashtag h in t.hashtags
    #         tag ← lowercase(h)
    #         if tag not in seen
    #             counts[tag] ← counts[tag] + 1
    #             seen.add(tag)

    # First Expand the hashtags array and group by hashtag and counts:
    {"$unwind": "$hashtags"},
    {
        "$group": {
            "_id": "$hashtags",
            "tweetCount": {"$sum": 1}
        }
    },

    # Pseudocode portion:
    # ranked ← sort counts by count in descending order
    # return first 100 entries of ranked // Return only the top 100

    # Then sort hashtags by frequency and return top 100
    {"$sort": {"tweetCount": -1, "_id": 1}},
    {"$limit": 100}
]

def run():
    return list(collection.aggregate(
        pipeline,
        allowDiskUse=True
    ))


if __name__ == "__main__":
    try:
        print("Top 100 hashtags:")
        print("Rank | Hashtag | Tweets")
        for rank, hashtag in enumerate(run(), start=1):
            print("Rank:", rank, "| Hashtag:", hashtag['_id'], "| Tweets:", hashtag['tweetCount'])
    finally:
        client.close()