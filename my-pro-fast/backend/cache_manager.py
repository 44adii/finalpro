import os
import json
import hashlib
import time
from typing import Optional, Dict, Any

class TTLCache:
    def __init__(self, cache_dir: str = ".cache_nyayagpt", ttl_seconds: int = 604800):
        """
        Initializes a file-based TTL Cache.
        :param ttl_seconds: Time to live in seconds (default is 7 days = 604800s).
        """
        self.cache_dir = cache_dir
        self.ttl_seconds = ttl_seconds
        
        # Create cache directory if it doesn't exist
        os.makedirs(self.cache_dir, exist_ok=True)

    def _generate_key(self, text: str, language: str = "english") -> str:
        """Generates an MD5 hash key based on the input text and language."""
        # Normalize text: lowercase, strip extra whitespace
        normalized_text = " ".join(text.lower().split())
        raw_key = f"{normalized_text}_{language}"
        return hashlib.md5(raw_key.encode('utf-8')).hexdigest()

    def _get_filepath(self, key: str) -> str:
        return os.path.join(self.cache_dir, f"{key}.json")

    def get(self, text: str, language: str = "english") -> Optional[Dict[str, Any]]:
        """
        Retrieves cached data if it exists and has not expired.
        """
        key = self._generate_key(text, language)
        filepath = self._get_filepath(key)

        if not os.path.exists(filepath):
            return None

        try:
            with open(filepath, 'r', encoding='utf-8') as f:
                data = json.load(f)
                
            # Check TTL
            timestamp = data.get("timestamp", 0)
            if time.time() - timestamp > self.ttl_seconds:
                # Expired, delete the file
                os.remove(filepath)
                return None
            
            print(f"✅ Cache HIT for key: {key}")
            return data.get("response")
            
        except (json.JSONDecodeError, IOError, KeyError) as e:
            print(f"⚠️ Cache read error: {e}")
            return None

    def set(self, text: str, response: Dict[str, Any], language: str = "english") -> None:
        """
        Saves the response to the cache with the current timestamp.
        """
        key = self._generate_key(text, language)
        filepath = self._get_filepath(key)
        
        cache_data = {
            "timestamp": time.time(),
            "response": response
        }
        
        try:
            with open(filepath, 'w', encoding='utf-8') as f:
                json.dump(cache_data, f, ensure_ascii=False, indent=4)
            print(f"[CACHE] Saved to Cache: {key}")
        except IOError as e:
            print(f"⚠️ Cache write error: {e}")

# Global instance
ttl_cache = TTLCache()
