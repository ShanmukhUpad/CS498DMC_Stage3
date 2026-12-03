# 1) Reply thread of blcklcfr

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
tweets = client["twitter"]["tweets"]


def run(screen_name="blcklcfr"):
    # The user's own tweets (screen name index)
    roots = list(tweets.find({"user.screenName": screen_name}))
    thread = {root["_id"]: root for root in roots}

    for root in roots:
        # Walk down the thread: replies, then replies to those (inReplyToId index)
        frontier = {root["_id"]}
        while frontier:
            replies = list(tweets.find({"inReplyToId": {"$in": list(frontier)}}))
            for reply in replies:
                thread[reply["_id"]] = reply
            frontier = {reply["_id"] for reply in replies}

        # Walk up so the thread starts at the tweet the user replied to
        parent = root
        while parent["inReplyToId"] is not None:
            parent = tweets.find_one({"_id": parent["inReplyToId"]})
            if parent is None:
                break
            thread[parent["_id"]] = parent

    # Union drops duplicates (keyed by id), then oldest first
    ordered = sorted(thread.values(), key=lambda tweet: tweet["createdAt"])

    # Ids as strings (too big for JavaScript numbers)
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
            print("User:", tweet["name"], "(@" + tweet["screenName"] + ")")
            print("Tweet:", tweet["text"])
            print()
    finally:
        client.close()

# Output (first tweet; all 31 are blcklcfr replying to their own previous tweet):
# Thread for blcklcfr: 31 tweets
# Time: 2018-05-12 14:00:06 | Id: 995302601720848386 | In reply to: None
# User: -ˏ`луна´ˎ- (@blcklcfr)
