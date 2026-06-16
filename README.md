# BigQuery Release Pulse ⚡

A modern, responsive web application built with **Python Flask** and **Vanilla HTML/CSS/JS** that aggregates, filters, and shares Google Cloud BigQuery release updates. The application parses Google's official XML feed and enables you to select specific bullet points or paragraphs from any update to instantly compose and post to X (Twitter).

---

## ✨ Features

*   **XML Atom Ingestion**: Parses the Google Cloud feed using namespaces (`http://www.w3.org/2005/Atom`).
*   **Dual-Layer Resilient Cache**: Implements an in-memory cache (15-minute expiry) and a persistent local JSON backup. Fallbacks automatically to cached files if the network fails.
*   **Live Manual Refresh**: Features a responsive loading spinner that fetches fresh data on-demand.
*   **Bullet-Level Selection**: Allows users to click on any list item or update block to target just that specific feature to share.
*   **Visual Tweet Composer Card**: Mimics X (Twitter) formatting with custom editing controls.
*   **SVG character limit visual progress ring**: Visual feedback for the 280-character limit (changes colors and disables submit upon breach).
*   **Instant Client-Side Filtering**: Searches titles and release descriptions in real time.

---

## 📂 Project Structure

```text
bq-releases-notes/
├── static/
│   ├── css/
│   │   └── style.css      # Core Design tokens, Glassmorphism, animations
│   └── js/
│       └── app.js         # AJAX Fetch, selection logic, composer handler
├── templates/
│   └── index.html         # Main dashboard layout structure
├── .gitignore             # Git exclusion rules
├── app.py                 # Flask server, XML parser, local cache
├── requirements.txt       # Python package list
└── README.md              # Project documentation
```

---

## 🚀 Getting Started

### 📋 Prerequisites
Make sure you have Python (version 3.8 or higher) installed on your system.

### ⚙️ Installation

1. Clone or navigate to the repository directory:
   ```bash
   cd bq-releases-notes
   ```

2. Install the necessary Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

### 🏃 Running the Application

1. Start the Flask development server:
   ```bash
   python app.py
   ```

2. Open your web browser and navigate to:
   ```url
   http://127.0.0.1:5000
   ```

---

## 🛠️ Built With

*   **Backend**: Python, [Flask](https://flask.palletsprojects.com/), [requests](https://requests.readthedocs.io/)
*   **Frontend**: Vanilla HTML5, CSS3 (CSS Custom Variables, Flexbox, CSS Grid), Vanilla ES6 JavaScript
*   **Icons**: [Lucide Icons](https://lucide.dev/)
*   **Fonts**: Google Fonts (Outfit & Inter)
