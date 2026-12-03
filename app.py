from flask import Flask, request
from pymongo.errors import PyMongoError

import query1reply_thread
import query2most_active_country
import query3most_tweets
import query4tweets_per_hashtag
import query5mutual_reply_trios
import query6verified_engagement

app = Flask(__name__, static_folder="static")
app.json.sort_keys = False


# The frontend page
@app.route("/")
def index():
    return app.send_static_file("index.html")


# Database errors go back to the page as a message
@app.errorhandler(PyMongoError)
def database_error(e):
    return {"error": str(e)}, 500


# Connection check and tweet count
@app.route("/api/status")
def status():
    return {"database": "twitter.tweets", "tweets": query1reply_thread.tweets.estimated_document_count()}


@app.route("/api/thread")
def thread():
    screen_name = request.args.get("screen_name", "blcklcfr").strip().lstrip("@")
    return {"rows": query1reply_thread.run(screen_name)}


@app.route("/api/countries")
def countries():
    return {"rows": query2most_active_country.run()}


@app.route("/api/users")
def users():
    return {"rows": query3most_tweets.run()}


@app.route("/api/hashtags")
def hashtags():
    return {"rows": query4tweets_per_hashtag.run()}


@app.route("/api/trios")
def trios():
    rows, mutual_pairs = query5mutual_reply_trios.run()
    return {"rows": rows, "mutualPairs": mutual_pairs}


@app.route("/api/engagement")
def engagement():
    return {"rows": query6verified_engagement.run()}


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000)
