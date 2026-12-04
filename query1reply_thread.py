# 1. Reply thread of blcklcfr

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
tweets = client["twitter"]["tweets"]


def run(screen_name="blcklcfr"):
    # The user's tweets
    roots = list(tweets.find({"user.screenName": screen_name}))
    thread = {root["_id"]: root for root in roots}

    # Replies to the user's tweets, then replies to those, skipping tweets already found
    frontier = set(thread)
    while frontier:
        replies = list(tweets.find({"inReplyToId": {"$in": list(frontier)}}))
        frontier = set()
        for reply in replies:
            if reply["_id"] not in thread:
                thread[reply["_id"]] = reply
                frontier.add(reply["_id"])

    # Tweets the user replied to, stopping at tweets already found
    for root in roots:
        parent = root
        while parent["inReplyToId"] is not None and parent["inReplyToId"] not in thread:
            parent = tweets.find_one({"_id": parent["inReplyToId"]})
            if parent is None:
                break
            thread[parent["_id"]] = parent

    # Sort oldest first
    ordered = sorted(thread.values(), key=lambda tweet: tweet["createdAt"])

    # Ids as strings for the frontend
    return [{
        "text": tweet["text"],
        "createdAt": tweet["createdAt"],
        "id": str(tweet["_id"]),
        "inReplyToId": str(tweet["inReplyToId"]) if tweet["inReplyToId"] else None,
        "name": tweet["user"]["name"],
        "screenName": tweet["user"]["screenName"],
    } for tweet in ordered]


if __name__ == "__main__":
    try:
        ordered = run()
        print("Thread for blcklcfr:", len(ordered), "tweets")
        for tweet in ordered:
            print("Time:", tweet["createdAt"], "| Id:", tweet["id"], "| In reply to:", tweet["inReplyToId"])
            print("User:", tweet["name"], "@" + tweet["screenName"])
            print("Tweet:", tweet["text"])
            print()
    finally:
        client.close()

# Output, first tweet shown:
# Thread for blcklcfr: 31 tweets
# Time: 2018-05-12 14:00:06 | Id: 995302601720848386 | In reply to: None
# User: -ˏ`луна´ˎ- @blcklcfr
