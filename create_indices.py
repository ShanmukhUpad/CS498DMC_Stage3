import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

client = MongoClient(os.getenv("MONGO_URI"))
tweets = client["twitter"]["tweets"]

# Indices for the six queries
tweets.create_index("user.screenName")  # Q1: find the user's tweets
tweets.create_index("inReplyToId")  # Q1 and Q5: follow reply chains
tweets.create_index("createdAt")  # Q1: order a thread by time
tweets.create_index("countryCode")  # Q2
tweets.create_index("user.id")  # Q3 and Q5: group and look up users
tweets.create_index("hashtags")  # Q4: multikey, one entry per hashtag
tweets.create_index([("user.verified", 1), ("tweetType", 1)])  # Q6

print(f"Indices on twitter.tweets: {sorted(tweets.index_information())}")
client.close()
