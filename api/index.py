from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
import yt_dlp

app = FastAPI(title="Instagram Downloader API")

# Enable CORS so the React Native app can call it
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/api/extract")
def extract_video_url(url: str = Query(..., description="Instagram Reel/Post URL")):
    try:
        ydl_opts = {
            'skip_download': True,
            'quiet': True,
            'no_warnings': True,
        }
        
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(url, download=False)
            video_url = info.get('url')
            
            if not video_url:
                # Try getting the best format direct url
                formats = info.get('formats', [])
                for f in reversed(formats):
                    if f.get('vcodec') != 'none' and f.get('acodec') != 'none':
                        video_url = f.get('url')
                        break
            
            if not video_url:
                raise HTTPException(status_code=404, detail="Direct video URL not found in post")
                
            return {
                "id": info.get("id"),
                "title": info.get("title", "instagram_video"),
                "video_url": video_url,
                "thumbnail": info.get("thumbnail"),
                "duration": info.get("duration")
            }
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
def home():
    return {"status": "ok", "message": "Instagram Downloader Python API is running"}
