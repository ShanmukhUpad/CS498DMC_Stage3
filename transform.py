import ijson
from datetime import datetime
from bson.int64 import Int64

def stream_tweets():
    for i in range(3, 11):
        datapath = f"data/Eurovision{i}.json"

        with open(datapath, "rb") as f:
            for item in ijson.items(f, "", multiple_values=True):
                stack = [item]

                while stack:
                    tweet = stack.pop()
                    yield tweet

                    for field in ["quoted_status", "retweeted_status"]:
                        nested = tweet.get(field)

                        if isinstance(nested, dict):
                            stack.append(nested)            


def transform_tweet(tweet):
    if not tweet.get("id_str") or not tweet.get("user"):
        return None

    user = tweet["user"]
    place = tweet.get("place") or {}
    extended = tweet.get("extended_tweet") or {}
    entities = extended.get("entities", tweet.get("entities", {}))

    reply_id = tweet.get("in_reply_to_status_id_str")

    if tweet.get("retweeted_status"):
        tweet_type = "retweet"
    elif tweet.get("is_quote_status"):
        tweet_type = "quote"
    elif reply_id:
        tweet_type = "reply"
    else:
        tweet_type = "simple"

    return {
        "_id": Int64(tweet["id_str"]),
        "createdAt": datetime.strptime(
            tweet["created_at"],
            "%a %b %d %H:%M:%S %z %Y"
        ),
        "text": extended.get(
            "full_text",
            tweet.get("full_text", tweet.get("text", ""))
        ),
        "user": {
            "id": Int64(user["id_str"]),
            "name": user["name"],
            "screenName": user["screen_name"],
            "verified": user["verified"]
        },
        "inReplyToId": Int64(reply_id) if reply_id else None,
        "country": place.get("country"),
        "countryCode": place.get("country_code"),
        "hashtags": sorted({
            h["text"].lower()
            for h in entities.get("hashtags", [])
        }),
        "tweetType": tweet_type
    }

def stream_cleaned_tweets():
    for tweet in stream_tweets():
        doc = transform_tweet(tweet)

        if doc is not None:
            yield doc