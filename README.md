# CS498DMC_Stage3

6 queries of the Twitter (Eurovision 2018) dataset in MongoDB Atlas

## Setup

1. `pip install -r requirements.txt`
2. `.env` file with `MONGO_URI=<Atlas connection string>`
3. Atlas Network Access: add your IP
4. Tweet files in `data/`: `Eurovision3.json` to `Eurovision10.json`

## Data cleaning and loading

```bash
python loader.py
python create_indexes.py
```

Cleaning (`transform.py`):
- Streamed with `ijson`
- Retweeted and quoted originals saved as their own tweets
- Records without `id_str` or `user` skipped
- Ids from `id_str` as 64-bit integers
- Only query fields kept: id, time, text, reply-to id, user (id, name, screen name, verified), country, hashtags
- `created_at` to UTC date
- Hashtags lowercased, duplicates removed
- Tweet type: simple, reply, retweet, quote
- Duplicate tweets skipped (upsert on `_id`)

## Running each query

```bash
python query1reply_thread.py
python query2most_active_country.py
python query3most_tweets.py
python query4tweets_per_hashtag.py
python query5mutual_reply_trios.py
python query6verified_engagement.py
```

## Starting the frontend

```bash
python app.py
```

Open http://localhost:5000
