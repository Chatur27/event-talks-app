document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const btnRefresh = document.getElementById('btn-refresh');
    const refreshIcon = document.getElementById('refresh-icon');
    const lastUpdatedEl = document.getElementById('last-updated');
    const statusTextEl = document.getElementById('status-text');
    const statusDotEl = document.querySelector('.status-dot');
    
    const releaseCountEl = document.getElementById('release-count');
    const searchInput = document.getElementById('search-input');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMsgEl = document.getElementById('error-msg');
    const btnRetry = document.getElementById('btn-retry');
    const releasesList = document.getElementById('releases-list');
    
    const composerPlaceholder = document.getElementById('composer-placeholder');
    const composerActive = document.getElementById('composer-active');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const tweetPreviewDate = document.getElementById('tweet-preview-date');
    const chkIncludeLink = document.getElementById('chk-include-link');
    const chkIncludeTags = document.getElementById('chk-include-tags');
    const charRingProgress = document.getElementById('char-ring-progress');
    const charCountEl = document.getElementById('char-count');
    const btnDeselect = document.getElementById('btn-deselect');
    const btnTweetSubmit = document.getElementById('btn-tweet-submit');
    const btnExport = document.getElementById('btn-export');
    const btnThemeToggle = document.getElementById('btn-theme-toggle');
    const sunIcon = btnThemeToggle.querySelector('.sun-icon');
    const moonIcon = btnThemeToggle.querySelector('.moon-icon');

    // State
    let releasesData = [];
    let selectedUpdateText = '';
    let selectedUpdateLink = '';
    let currentlySelectedElement = null;

    // SVG character ring circumference
    const RING_CIRCUMFERENCE = 88; // 2 * pi * r (r=14)
    charRingProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
    charRingProgress.style.strokeDashoffset = RING_CIRCUMFERENCE;

    // Initialize Lucide Icons
    lucide.createIcons();

    // Theme Switcher Initialization & Event Listener
    const isLight = document.body.classList.contains('light-theme');
    if (isLight) {
        sunIcon.classList.remove('hidden');
        moonIcon.classList.add('hidden');
    } else {
        sunIcon.classList.add('hidden');
        moonIcon.classList.remove('hidden');
    }

    btnThemeToggle.addEventListener('click', () => {
        document.body.classList.toggle('light-theme');
        const activeTheme = document.body.classList.contains('light-theme');
        
        if (activeTheme) {
            sunIcon.classList.remove('hidden');
            moonIcon.classList.add('hidden');
            localStorage.setItem('theme', 'light');
        } else {
            sunIcon.classList.add('hidden');
            moonIcon.classList.remove('hidden');
            localStorage.setItem('theme', 'dark');
        }
    });

    // Set time/date for Tweet preview
    updateTweetTime();

    // Fetch data on load
    fetchReleases();

    // Event Listeners
    btnRefresh.addEventListener('click', () => fetchReleases(true));
    btnRetry.addEventListener('click', () => fetchReleases(true));
    btnDeselect.addEventListener('click', deselectCurrent);
    searchInput.addEventListener('input', filterReleases);
    btnExport.addEventListener('click', exportToCSV);
    
    // Composer update listeners
    tweetTextarea.addEventListener('input', handleTweetManualEdit);
    chkIncludeLink.addEventListener('change', updateTweetText);
    chkIncludeTags.addEventListener('change', updateTweetText);
    btnTweetSubmit.addEventListener('click', submitTweet);

    // Fetch releases from backend
    async function fetchReleases(forceRefresh = false) {
        setLoading(true);
        deselectCurrent();
        
        const url = forceRefresh ? '/api/releases?refresh=true' : '/api/releases';
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.message || 'Failed to fetch release notes.');
            }
            
            const data = await response.json();
            releasesData = data.releases || [];
            
            // Update UI status
            lastUpdatedEl.textContent = formatTimeAgo(data.last_updated) || 'Just now';
            lastUpdatedEl.title = data.last_updated;
            
            // Format status based on source
            updateStatusIndicator(data.source);
            
            // Render releases
            renderReleases(releasesData);
            setLoading(false);
        } catch (error) {
            console.error('Error fetching release notes:', error);
            errorMsgEl.textContent = error.message || 'Could not reach the backend server.';
            setLoading(false, true);
        }
    }

    function setLoading(isLoading, hasError = false) {
        if (isLoading) {
            btnRefresh.classList.add('loading');
            btnRefresh.disabled = true;
            loadingState.classList.remove('hidden');
            errorState.classList.add('hidden');
            releasesList.classList.add('hidden');
            updateStatusIndicator('syncing');
        } else {
            btnRefresh.classList.remove('loading');
            btnRefresh.disabled = false;
            loadingState.classList.add('hidden');
            
            if (hasError) {
                errorState.classList.remove('hidden');
                releasesList.classList.add('hidden');
                updateStatusIndicator('error');
            } else {
                errorState.classList.add('hidden');
                releasesList.classList.remove('hidden');
            }
        }
    }

    function updateStatusIndicator(source) {
        statusDotEl.className = 'status-dot';
        
        if (source === 'network_fetch') {
            statusDotEl.classList.add('green');
            statusTextEl.textContent = 'Synced Live';
        } else if (source === 'cache_hit') {
            statusDotEl.classList.add('green');
            statusTextEl.textContent = 'Synced (Cached)';
        } else if (source === 'fallback_cache' || source === 'fallback_stale_memory') {
            statusDotEl.classList.add('orange');
            statusTextEl.textContent = 'Offline Mode';
        } else if (source === 'syncing') {
            statusDotEl.classList.add('orange', 'pulse');
            statusTextEl.textContent = 'Syncing...';
        } else {
            statusDotEl.classList.add('danger');
            statusTextEl.textContent = 'Error';
        }
    }

    // Render release cards in the feed
    function renderReleases(releases) {
        releasesList.innerHTML = '';
        releaseCountEl.textContent = `${releases.length} release${releases.length !== 1 ? 's' : ''}`;

        if (releases.length === 0) {
            releasesList.innerHTML = `
                <div class="loading-state">
                    <i data-lucide="info" style="width: 36px; height: 36px; color: var(--text-muted); margin-bottom: 12px;"></i>
                    <p>No release notes found matching your criteria.</p>
                </div>
            `;
            lucide.createIcons();
            return;
        }

        releases.forEach(release => {
            const card = document.createElement('article');
            card.className = 'release-group-card';
            card.dataset.id = release.id;
            
            // Clean content element
            let contentHtml = release.content;
            
            card.innerHTML = `
                <div class="release-card-header">
                    <h3>${escapeHtml(release.title)}</h3>
                    <span class="release-date-badge">${escapeHtml(release.display_date)}</span>
                </div>
                <div class="release-card-content">
                    ${contentHtml}
                </div>
                <div class="release-card-footer">
                    <button class="btn-copy-card" title="Copy release notes to clipboard">
                        <i data-lucide="copy"></i>
                        <span>Copy Notes</span>
                    </button>
                    <a href="${escapeHtml(release.link)}" target="_blank" rel="noopener noreferrer" class="release-link">
                        <span>Original Feed Link</span>
                        <i data-lucide="external-link"></i>
                    </a>
                </div>
            `;
            
            releasesList.appendChild(card);
            
            // Attach copy event to button
            const btnCopy = card.querySelector('.btn-copy-card');
            btnCopy.addEventListener('click', (e) => {
                e.stopPropagation();
                copyCardContent(card, btnCopy);
            });
            
            // Post-process the content of the card to make updates selectable
            makeContentSelectable(card.querySelector('.release-card-content'), release.link);
        });

        // Re-run Lucide icons for injected markup
        lucide.createIcons();
    }

    // Identify update items in HTML and attach handlers
    function makeContentSelectable(contentContainer, releaseLink) {
        // Selectable items can be list items, or if no list items exist, paragraphs
        let items = contentContainer.querySelectorAll('li');
        
        if (items.length === 0) {
            // Fallback to paragraphs if no list elements, but exclude headers/strong titles
            const allParagraphs = contentContainer.querySelectorAll('p');
            items = Array.from(allParagraphs).filter(p => {
                // Avoid paragraphs that look like section titles (short, bold, or has strong headers)
                const text = p.textContent.trim();
                const hasStrongOnly = p.children.length === 1 && p.children[0].tagName === 'STRONG';
                return text.length > 20 && !hasStrongOnly;
            });
        }

        items.forEach(item => {
            item.classList.add('selectable-update');
            item.title = "Click to select this update to Tweet";
            
            item.addEventListener('click', (e) => {
                // Ignore clicks if the user is clicking an anchor tag link within the text
                if (e.target.tagName === 'A') return;
                
                e.stopPropagation();
                selectUpdate(item, item.textContent.trim(), releaseLink);
            });
        });
    }

    // Select a specific update block
    function selectUpdate(element, text, link) {
        // Clear previous selection
        if (currentlySelectedElement) {
            currentlySelectedElement.classList.remove('selected');
        }
        
        // If clicking the same element again, toggle off
        if (currentlySelectedElement === element) {
            deselectCurrent();
            return;
        }
        
        currentlySelectedElement = element;
        element.classList.add('selected');
        
        // Clean text - remove excessive newlines and spaces
        selectedUpdateText = text.replace(/\s+/g, ' ').trim();
        // Google release notes lists often start with bullet characters or prefixes, clean them
        selectedUpdateText = selectedUpdateText.replace(/^[\u2022\-\*\s]+/, '');
        
        selectedUpdateLink = link;
        
        // Show composer
        composerPlaceholder.classList.add('hidden');
        composerActive.classList.remove('hidden');
        
        // Focus/scroll on mobile
        if (window.innerWidth <= 992) {
            composerActive.scrollIntoView({ behavior: 'smooth' });
        }
        
        // Compile and update Composer preview
        updateTweetText();
        updateTweetTime();
    }

    // Deselect active item
    function deselectCurrent() {
        if (currentlySelectedElement) {
            currentlySelectedElement.classList.remove('selected');
        }
        currentlySelectedElement = null;
        selectedUpdateText = '';
        selectedUpdateLink = '';
        
        composerActive.classList.add('hidden');
        composerPlaceholder.classList.remove('hidden');
    }

    // Generate/regenerate Tweet text based on checkboxes
    function updateTweetText() {
        if (!selectedUpdateText) return;
        
        let tweetContent = selectedUpdateText;
        
        // Append Link
        if (chkIncludeLink.checked && selectedUpdateLink) {
            tweetContent += `\n\nDocs: ${selectedUpdateLink}`;
        }
        
        // Append Hashtags
        if (chkIncludeTags.checked) {
            tweetContent += `\n\n#BigQuery #GoogleCloud`;
        }
        
        tweetTextarea.value = tweetContent;
        validateTweetLength(tweetContent);
    }

    // Handle when user edits the Tweet text box manually
    function handleTweetManualEdit() {
        validateTweetLength(tweetTextarea.value);
    }

    // Calculate characters and render limits
    function validateTweetLength(text) {
        const charCount = text.length;
        charCountEl.textContent = `${charCount}/280`;
        
        // Character Ring animation
        const limitRatio = Math.min(charCount / 280, 1);
        const offset = RING_CIRCUMFERENCE - (limitRatio * RING_CIRCUMFERENCE);
        charRingProgress.style.strokeDashoffset = offset;
        
        // Warnings based on limit
        charCountEl.className = 'char-count';
        charRingProgress.className = 'ring-progress';
        
        if (charCount > 280) {
            charCountEl.classList.add('danger');
            charRingProgress.classList.add('danger');
            btnTweetSubmit.disabled = true;
        } else if (charCount >= 250) {
            charRingProgress.classList.add('warn');
            btnTweetSubmit.disabled = false;
        } else {
            btnTweetSubmit.disabled = charCount === 0;
        }
    }

    // Launch Twitter share window
    function submitTweet() {
        const tweetText = tweetTextarea.value.trim();
        if (!tweetText || tweetText.length > 280) return;
        
        const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
        window.open(shareUrl, '_blank', 'width=550,height=420,toolbar=no,menubar=no,scrollbars=yes');
    }

    // Filter releases based on search input
    function filterReleases() {
        const query = searchInput.value.toLowerCase().trim();
        const cards = releasesList.querySelectorAll('.release-group-card');
        let visibleCount = 0;

        cards.forEach(card => {
            const title = card.querySelector('h3').textContent.toLowerCase();
            const content = card.querySelector('.release-card-content').textContent.toLowerCase();
            
            if (title.includes(query) || content.includes(query)) {
                card.classList.remove('hidden');
                visibleCount++;
                
                // Highlight search results inside selectable texts (optional feature, we just filter)
            } else {
                card.classList.add('hidden');
            }
        });
        
        releaseCountEl.textContent = `${visibleCount} match${visibleCount !== 1 ? 'es' : ''}`;
    }

    // Utility: Format Date Time
    function updateTweetTime() {
        const now = new Date();
        const timeOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
        const dateOptions = { month: 'short', day: 'numeric', year: 'numeric' };
        
        const timeString = now.toLocaleTimeString('en-US', timeOptions);
        const dateString = now.toLocaleDateString('en-US', dateOptions);
        
        tweetPreviewDate.textContent = `${timeString} · ${dateString}`;
    }

    // Utility: Format API date (Time ago)
    function formatTimeAgo(dateStr) {
        if (!dateStr) return '';
        try {
            // Try to parse standard string: 2026-06-16 02:08:24
            // Replace space with T to make it ISO-compliant
            const cleanStr = dateStr.includes(' ') ? dateStr.replace(' ', 'T') : dateStr;
            const past = new Date(cleanStr);
            const now = new Date();
            const diffMs = now - past;
            
            if (isNaN(diffMs)) return dateStr;
            
            const diffMins = Math.round(diffMs / 60000);
            const diffHours = Math.round(diffMs / 3600000);
            
            if (diffMins < 1) return 'Just now';
            if (diffMins < 60) return `${diffMins}m ago`;
            if (diffHours < 24) return `${diffHours}h ago`;
            
            return past.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch (e) {
            return dateStr;
        }
    }

    // Utility: Escape HTML characters
    function escapeHtml(unsafe) {
        if (!unsafe) return "";
        return unsafe
             .replace(/&/g, "&amp;")
             .replace(/</g, "&lt;")
             .replace(/>/g, "&gt;")
             .replace(/"/g, "&quot;")
             .replace(/'/g, "&#039;");
    }

    // Utility: Copy entire card's text to clipboard
    function copyCardContent(cardElement, buttonElement) {
        const contentArea = cardElement.querySelector('.release-card-content');
        const textToCopy = contentArea.innerText || contentArea.textContent || "";
        
        navigator.clipboard.writeText(textToCopy).then(() => {
            const icon = buttonElement.querySelector('i');
            const label = buttonElement.querySelector('span');
            
            buttonElement.classList.add('copied');
            buttonElement.title = "Copied!";
            icon.setAttribute('data-lucide', 'check');
            label.textContent = "Copied!";
            lucide.createIcons();
            
            setTimeout(() => {
                buttonElement.classList.remove('copied');
                buttonElement.title = "Copy release notes to clipboard";
                icon.setAttribute('data-lucide', 'copy');
                label.textContent = "Copy Notes";
                lucide.createIcons();
            }, 2000);
        }).catch(err => {
            console.error('Could not copy text: ', err);
        });
    }

    // Utility: Export all releases (or filtered ones) to CSV
    function exportToCSV() {
        if (!releasesData || releasesData.length === 0) {
            alert("No data available to export.");
            return;
        }

        const query = searchInput.value.toLowerCase().trim();
        let exportList = releasesData;
        
        if (query) {
            exportList = releasesData.filter(release => {
                const title = release.title.toLowerCase();
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = release.content;
                const contentText = tempDiv.textContent.toLowerCase();
                return title.includes(query) || contentText.includes(query);
            });
        }

        if (exportList.length === 0) {
            alert("No matching records found to export.");
            return;
        }

        const escapeCsv = (str) => {
            if (str === null || str === undefined) return '""';
            const cleanStr = String(str).replace(/"/g, '""');
            return `"${cleanStr}"`;
        };

        let csvContent = "Date,Title,URL,Description\n";

        exportList.forEach(release => {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = release.content;
            let plainText = tempDiv.innerText || tempDiv.textContent || "";
            plainText = plainText.trim();

            csvContent += `${escapeCsv(release.display_date)},${escapeCsv(release.title)},${escapeCsv(release.link)},${escapeCsv(plainText)}\n`;
        });

        try {
            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            
            link.setAttribute("href", url);
            
            const filename = query ? `bigquery_releases_filtered_${new Date().toISOString().slice(0,10)}.csv` : `bigquery_releases_${new Date().toISOString().slice(0,10)}.csv`;
            link.setAttribute("download", filename);
            link.style.visibility = 'hidden';
            
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            URL.revokeObjectURL(url);
        } catch (error) {
            console.error("CSV Export failed: ", error);
            alert("Failed to export CSV file.");
        }
    }
});
