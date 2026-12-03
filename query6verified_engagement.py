# 6) Tweet type percentages for each verified user

import os
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()
uri = os.getenv("MONGO_URI")

client = MongoClient(uri, serverSelectionTimeoutMS=10000)
tweets = client["twitter"]["tweets"]


def run():
    # Tweet counts by user and tweet type (user.verified + tweetType index)
    counts = {}
    totals = {}
    names = {}
    for tweet in tweets.find({"user.verified": True}, {"user": 1, "tweetType": 1}):
        user = tweet["user"]["id"]
        kind = tweet["tweetType"]
        counts.setdefault(user, {})
        counts[user][kind] = counts[user].get(kind, 0) + 1
        totals[user] = totals.get(user, 0) + 1
        names[user] = (tweet["user"]["name"], tweet["user"]["screenName"])

    # Percentage of each type per user, most tweets first
    results = []
    for user in sorted(totals, key=totals.get, reverse=True):
        percentage = {"name": names[user][0], "screenName": names[user][1], "total": totals[user]}
        for kind in ["simple", "reply", "retweet", "quote"]:
            percentage[kind] = round(counts[user].get(kind, 0) / totals[user] * 100, 1)
        results.append(percentage)
    return results


if __name__ == "__main__":
    try:
        results = run()
        print("Verified users:", len(results))
        print("Name | Screen name | Simple % | Reply % | Retweet % | Quote %")
        for result in results:
            print(result["name"], "|", "@" + result["screenName"], "|", result["simple"], "|",
                  result["reply"], "|", result["retweet"], "|", result["quote"])
    finally:
        client.close()

# Output (first rows of 5028 verified users):
# Name | Screen name | Simple % | Reply % | Retweet % | Quote %
# Madame Monsieur #VOTEMERCY #13 | @MadameMonsieur | 25.1 | 28.8 | 42.3 | 3.7
# eurovision_rtve | @eurovision_tve | 92.4 | 0.0 | 7.0 | 0.6
