# 5) Which three users all replied to each other?

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
tweets = client["twitter"]["tweets"]


def run():
    # Every reply and the original tweet
    reply_tweets = list(tweets.find({"inReplyToId": {"$ne": None}}, {"user.id": 1, "inReplyToId": 1}))
    original_ids = list({reply["inReplyToId"] for reply in reply_tweets})
    authors = {}
    for start in range(0, len(original_ids), 10000):
        batch = original_ids[start:start + 10000]
        for original in tweets.find({"_id": {"$in": batch}}, {"user.id": 1}):
            authors[original["_id"]] = original["user"]["id"]

    # Pairs of users where one replied to the other
    replies = set()
    for reply in reply_tweets:
        author = authors.get(reply["inReplyToId"])
        if author is not None and reply["user"]["id"] != author:
            replies.add((reply["user"]["id"], author))

    # Users who replied to each other
    mutual = set()
    for replier, replied_to in replies:
        if (replied_to, replier) in replies:
            mutual.add((min(replier, replied_to), max(replier, replied_to)))

    # Triangles of mutual relationships
    users = {user for pair in mutual for user in pair}
    trios = set()
    for user_a, user_b in mutual:
        for user_c in users:
            if user_c > user_b and (user_a, user_c) in mutual and (user_b, user_c) in mutual:
                trios.add((user_a, user_b, user_c))

    # Names and screen names for each trio
    names = {}
    trio_users = list({user for trio in trios for user in trio})
    for tweet in tweets.find({"user.id": {"$in": trio_users}}, {"user": 1}):
        names[tweet["user"]["id"]] = {"name": tweet["user"]["name"], "screenName": tweet["user"]["screenName"]}

    return [[names[user] for user in trio] for trio in sorted(trios)], len(mutual)


if __name__ == "__main__":
    try:
        trios, mutual_pairs = run()
        print("Mutual reply trios:", len(trios))
        for trio in trios:
            print(" | ".join(user["name"] + " (@" + user["screenName"] + ")" for user in trio))
    finally:
        client.close()

# Output:
# Mutual reply trios: 3
# Iva Vistica (@IvaVistica) | ησα (@noastyles22) | Rambo🤑 (@Rambojan0)
# Neil Briscoe (@neilmbriscoe) | Andrew (@CrackedW_Screen) | Alan Taylor-Jones (@alantaylorjones)
# Kohli (@Kohlberger49) | ᴘᴏꜱɪᴛɪᴠɪᴛᴀᴇ (@FerkleKalaus) | NEPTUNE. (@_moonlighqueen_)
