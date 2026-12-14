# Putting Gati Gawah online

The phone camera and GPS only work on an **https** address.

## Option A: your Mac plus a free tunnel (fastest, best for a demo)
The Mac does the measuring with its Neural Engine, about 49 frames a second.
```bash
.venv/bin/uvicorn backend.app:app
```
```bash
cd frontend && NEXT_PUBLIC_API_URL=/api npm run build && npm start
```
```bash
cloudflared tunnel --url http://localhost:3000
```
Install the last one with `brew install cloudflared`. It prints a public https address that works while the Mac
is awake. Anyone with the address can use the app and see every site in it.

## Option B: any Linux server with Docker
```bash
docker build -t gati-gawah .
```
```bash
docker run -d --restart unless-stopped -p 3000:3000 -v gati-db:/app/data/db -e GATI_DATA=/app/data/db gati-gawah
```
Put it behind the host's https (most container hosts add it for you). Aim for 4 CPU cores and 4 GB of memory.
This image has **not** been built or run yet.

## How long a video takes
The upload is followed by a background job with a progress bar; nothing is streamed back, so nothing buffers.

| 10-minute, 30 fps video | Time |
|---|---|
| MacBook Air M4, CoreML | about 6 minutes (from the throughput test) |
| 2 M4 cores, CPU only | about 18 minutes (estimated from 16.6 frames a second) |
| Small cloud server, 2 shared cores | likely 40 minutes or more (a guess; measure on the real host) |

Accuracy was measured with CoreML. **It has not been measured for CPU-only servers**, so test it before trusting
their speeds. Skipping every 2nd frame to save time was tried and rejected: error rose from 2.65 to 3.4 km/h and
51 of 309 vehicles were missed.

Upload adds time: 10 minutes of 720p is about 300 MB, roughly 4 minutes at 10 Mbps.
For quick results, record 2 to 3 minutes.

## Before opening it to the public
- There are no accounts. Every visitor sees every site, video result and letter.
- Videos are measured one at a time; others wait in line.
- Raw video is deleted after measuring. Uploads are capped by `GATI_MAX_MB` (500 in the image).
- On hosts without a persistent disk, results are lost on restart.
