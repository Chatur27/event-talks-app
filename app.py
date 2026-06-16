import os
import time
import logging
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

# Set up logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Configuration
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_FILE = "releases_cache.json"
CACHE_EXPIRY_SECONDS = 900  # 15 minutes

# In-memory cache variables
_cached_data = None
_last_fetch_time = 0

def parse_xml_feed(xml_content):
    """
    Parses the BigQuery Atom feed XML and returns a list of formatted release note entries.
    """
    try:
        # Atom namespace
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        # Parse XML
        root = ET.fromstring(xml_content)
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            # Title
            title_elem = entry.find('atom:title', ns)
            title = title_elem.text.strip() if title_elem is not None and title_elem.text else "BigQuery Update"
            
            # Updated Date
            updated_elem = entry.find('atom:updated', ns)
            updated = updated_elem.text.strip() if updated_elem is not None and updated_elem.text else ""
            
            # ID
            id_elem = entry.find('atom:id', ns)
            entry_id = id_elem.text.strip() if id_elem is not None and id_elem.text else ""
            
            # Link
            link_elem = entry.find('atom:link[@rel="alternate"]', ns)
            if link_elem is None:
                link_elem = entry.find('atom:link', ns)
            link = link_elem.attrib.get('href', '') if link_elem is not None else ""
            
            # HTML Content
            content_elem = entry.find('atom:content', ns)
            content = content_elem.text.strip() if content_elem is not None and content_elem.text else ""
            
            # Format Date for display (e.g., "June 15, 2026")
            # Usually feed updated is formatted like: 2026-06-15T00:00:00Z
            display_date = updated
            if updated:
                try:
                    # Try to parse standard ISO format
                    # e.g., 2026-06-15T00:00:00Z or similar
                    clean_date = updated.split('T')[0]
                    from datetime import datetime
                    dt = datetime.strptime(clean_date, "%Y-%m-%d")
                    display_date = dt.strftime("%B %d, %Y")
                except Exception as e:
                    logger.warning(f"Failed to parse date string '{updated}': {e}")
            
            entries.append({
                "id": entry_id,
                "title": title,
                "updated": updated,
                "display_date": display_date,
                "link": link,
                "content": content
            })
            
        return entries
    except Exception as e:
        logger.error(f"Error parsing XML content: {e}")
        raise

def fetch_and_cache_releases(force_refresh=False):
    """
    Fetches the release notes from the RSS feed, parses them, and updates the cache.
    Uses memory cache and falls back to a local JSON cache file if network fails.
    """
    global _cached_data, _last_fetch_time
    
    current_time = time.time()
    
    # Return cached data if valid and not forced
    if not force_refresh and _cached_data and (current_time - _last_fetch_time < CACHE_EXPIRY_SECONDS):
        logger.info("Serving from in-memory cache")
        return _cached_data, "cache_hit"
    
    # Try fetching from network
    try:
        logger.info(f"Fetching BigQuery releases from: {FEED_URL}")
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse XML
        parsed_entries = parse_xml_feed(response.content)
        
        # Update cache
        _cached_data = parsed_entries
        _last_fetch_time = current_time
        
        # Write to JSON file for persistence/fallback
        try:
            import json
            with open(CACHE_FILE, 'w', encoding='utf-8') as f:
                json.dump({
                    "last_updated": current_time,
                    "entries": parsed_entries
                }, f, ensure_ascii=False, indent=2)
            logger.info("Successfully updated persistent JSON cache file")
        except Exception as file_err:
            logger.error(f"Failed to write to local JSON cache: {file_err}")
            
        return parsed_entries, "network_fetch"
        
    except Exception as network_err:
        logger.error(f"Network error or parse failed: {network_err}")
        
        # Fallback to local JSON cache file if network fails
        if os.path.exists(CACHE_FILE):
            try:
                import json
                logger.info("Attempting fallback to persistent JSON cache file")
                with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    
                # Restore memory cache
                _cached_data = data.get("entries", [])
                _last_fetch_time = data.get("last_updated", 0)
                
                # If we forced a refresh but failed, we still want to inform the user it is cached
                return _cached_data, "fallback_cache"
            except Exception as file_err:
                logger.error(f"Failed to read from persistent JSON cache fallback: {file_err}")
                
        # If no cache exists and network failed
        if _cached_data:
            logger.info("Returning stale in-memory cache as absolute fallback")
            return _cached_data, "fallback_stale_memory"
            
        raise Exception(f"Failed to fetch feed and no cached data is available. Error: {str(network_err)}")

@app.route('/')
def index():
    """Renders the main web interface."""
    return render_template('index.html')

@app.route('/api/releases', methods=['GET'])
def get_releases():
    """
    API endpoint to retrieve BigQuery release notes.
    Accepts 'refresh=true' to force a network fetch.
    """
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    try:
        entries, source = fetch_and_cache_releases(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "source": source,
            "count": len(entries),
            "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(_last_fetch_time)),
            "releases": entries
        })
    except Exception as e:
        logger.exception("Error in /api/releases endpoint")
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Create templates and static dirs if not exist
    os.makedirs('templates', exist_ok=True)
    os.makedirs('static/css', exist_ok=True)
    os.makedirs('static/js', exist_ok=True)
    
    logger.info("Starting Flask application on port 5000")
    app.run(debug=True, host='127.0.0.1', port=5000)
