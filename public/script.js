// Global variables
let currentTrackers = [];
let currentSort = { column: null, direction: 'asc' };

// DOM elements
const analyzeForm = document.getElementById('analyzeForm');
const websiteUrlInput = document.getElementById('websiteUrl');
const analyzeBtn = document.getElementById('analyzeBtn');
const loader = document.getElementById('loader');
const resultsSection = document.getElementById('resultsSection');
const errorSection = document.getElementById('errorSection');
const resultsTableBody = document.getElementById('resultsTableBody');
const typeFilter = document.getElementById('typeFilter');
const searchInput = document.getElementById('searchInput');
const noResults = document.getElementById('noResults');

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    setupEventListeners();
    
    // Set focus on URL input
    websiteUrlInput.focus();
    
    // Check for URL parameter
    const urlParams = new URLSearchParams(window.location.search);
    const url = urlParams.get('url');
    if (url) {
        websiteUrlInput.value = url;
        analyzeWebsite(url);
    }
});

function setupEventListeners() {
    // Form submission
    analyzeForm.addEventListener('submit', handleFormSubmit);
    
    // Filter and search
    typeFilter.addEventListener('change', applyFilters);
    searchInput.addEventListener('input', debounce(applyFilters, 300));
    
    // Table sorting
    document.querySelectorAll('.sortable').forEach(header => {
        header.addEventListener('click', () => handleSort(header.dataset.sort));
    });
    
    // URL input changes
    websiteUrlInput.addEventListener('input', function() {
        clearError();
    });
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const url = websiteUrlInput.value.trim();
    if (!url) {
        showError('Please enter a valid URL');
        return;
    }
    
    // Add protocol if missing
    let formattedUrl = url;
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
        formattedUrl = 'https://' + url;
    }
    
    websiteUrlInput.value = formattedUrl;
    analyzeWebsite(formattedUrl);
}

async function analyzeWebsite(url) {
    setLoadingState(true);
    hideError();
    hideResults();
    
    try {
        const response = await fetch('/api/analyze', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ url })
        });
        
        const result = await response.json();
        
        if (result.success) {
            displayResults(result);
        } else {
            showEnhancedError(result);
        }
    } catch (error) {
        console.error('Analysis error:', error);
        showError('Network error. Please check your connection and try again.');
    } finally {
        setLoadingState(false);
    }
}

function setLoadingState(loading) {
    if (loading) {
        analyzeBtn.classList.add('loading');
        analyzeBtn.disabled = true;
    } else {
        analyzeBtn.classList.remove('loading');
        analyzeBtn.disabled = false;
    }
}

function displayResults(result) {
    currentTrackers = result.trackers;
    
    // Update result metadata
    document.getElementById('analyzedUrl').textContent = result.domain;
    document.getElementById('analyzedTime').textContent = formatDate(result.analyzedAt);
    document.getElementById('totalTrackers').textContent = result.totalTrackers;
    document.getElementById('totalScripts').textContent = result.externalScripts;
    
    // Populate type filter
    populateTypeFilter();
    
    // Display the results
    renderTable();
    showResults();
    
    // Update URL parameter
    const url = new URL(window.location);
    url.searchParams.set('url', result.url);
    window.history.replaceState({}, '', url);
}

function populateTypeFilter() {
    const types = [...new Set(currentTrackers.map(tracker => tracker.type))].sort();
    
    // Clear existing options except "All Types"
    typeFilter.innerHTML = '<option value="">All Types</option>';
    
    types.forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = type;
        typeFilter.appendChild(option);
    });
}

function renderTable(trackers = null) {
    const trackersToRender = trackers || currentTrackers;
    
    if (trackersToRender.length === 0) {
        showNoResults();
        return;
    }
    
    hideNoResults();
    
    resultsTableBody.innerHTML = '';
    
    trackersToRender.forEach(tracker => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>
                <div class="tracker-name">${escapeHtml(tracker.name)}</div>
            </td>
            <td>
                <span class="tracker-type ${getTypeClass(tracker.type)}">${escapeHtml(tracker.type)}</span>
            </td>
            <td>
                <div class="tracker-description">${escapeHtml(tracker.description)}</div>
            </td>
            <td>
                <div class="tracker-count">${tracker.count}</div>
            </td>
            <td>
                <div class="tracker-ids">
                    ${tracker.ids.map(id => `<span class="id-item" title="${escapeHtml(id)}">${escapeHtml(truncateText(id, 50))}</span>`).join('')}
                </div>
            </td>
        `;
        resultsTableBody.appendChild(row);
    });
}

function getTypeClass(type) {
    return 'type-' + type.toLowerCase().replace(/[^a-z0-9]/g, '-');
}

function applyFilters() {
    let filteredTrackers = currentTrackers;
    
    // Filter by type
    const selectedType = typeFilter.value;
    if (selectedType) {
        filteredTrackers = filteredTrackers.filter(tracker => tracker.type === selectedType);
    }
    
    // Filter by search term
    const searchTerm = searchInput.value.toLowerCase().trim();
    if (searchTerm) {
        filteredTrackers = filteredTrackers.filter(tracker =>
            tracker.name.toLowerCase().includes(searchTerm) ||
            tracker.type.toLowerCase().includes(searchTerm) ||
            tracker.description.toLowerCase().includes(searchTerm) ||
            tracker.ids.some(id => id.toLowerCase().includes(searchTerm))
        );
    }
    
    renderTable(filteredTrackers);
}

function handleSort(column) {
    // Update sort state
    if (currentSort.column === column) {
        currentSort.direction = currentSort.direction === 'asc' ? 'desc' : 'asc';
    } else {
        currentSort.column = column;
        currentSort.direction = 'asc';
    }
    
    // Update UI
    updateSortIndicators();
    
    // Sort the data
    const sortedTrackers = [...currentTrackers].sort((a, b) => {
        let aValue = a[column];
        let bValue = b[column];
        
        // Handle different data types
        if (column === 'count') {
            aValue = parseInt(aValue);
            bValue = parseInt(bValue);
        } else if (typeof aValue === 'string') {
            aValue = aValue.toLowerCase();
            bValue = bValue.toLowerCase();
        }
        
        if (aValue < bValue) return currentSort.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return currentSort.direction === 'asc' ? 1 : -1;
        return 0;
    });
    
    currentTrackers = sortedTrackers;
    applyFilters(); // Re-apply filters with sorted data
}

function updateSortIndicators() {
    // Clear all sort indicators
    document.querySelectorAll('.sortable').forEach(header => {
        header.classList.remove('sort-asc', 'sort-desc');
    });
    
    // Add indicator to current sort column
    if (currentSort.column) {
        const header = document.querySelector(`[data-sort="${currentSort.column}"]`);
        if (header) {
            header.classList.add(`sort-${currentSort.direction}`);
        }
    }
}

function showResults() {
    resultsSection.style.display = 'block';
    errorSection.style.display = 'none';
}

function hideResults() {
    resultsSection.style.display = 'none';
}

function showError(message) {
    document.getElementById('errorMessage').textContent = message;
    errorSection.style.display = 'block';
    resultsSection.style.display = 'none';
}

function showEnhancedError(result) {
    const errorMessage = document.getElementById('errorMessage');
    const blockType = result.blockType || 'unknown';
    const suggestion = result.suggestion || 'Please try again later.';
    
    let message = result.error || 'Failed to analyze website';
    
    // Create enhanced error message with block type detection
    if (blockType === 'cloudflare_challenge') {
        message = `🛡️ Cloudflare Protection Detected\n\n${result.error}\n\n💡 Suggestion: ${suggestion}\n\n🔧 This website is protected by Cloudflare's bot detection. The site owner has configured it to block automated requests like ours. This is not related to OneTrust cookie consent - it's a security measure.`;
    } else if (blockType === 'cloudflare_block') {
        message = `🛡️ Cloudflare Security Block\n\n${result.error}\n\n💡 Suggestion: ${suggestion}`;
    } else if (blockType === 'forbidden') {
        message = `🚫 Access Forbidden\n\n${result.error}\n\n💡 Suggestion: ${suggestion}`;
    } else if (blockType === 'rate_limit') {
        message = `⏱️ Rate Limited\n\n${result.error}\n\n💡 Suggestion: ${suggestion}`;
    } else {
        message = `❌ Analysis Failed\n\n${result.error}\n\n💡 Suggestion: ${suggestion}`;
    }
    
    // Display the error with better formatting
    errorMessage.innerHTML = escapeHtml(message).replace(/\n/g, '<br>');
    errorSection.style.display = 'block';
    resultsSection.style.display = 'none';
}

function hideError() {
    errorSection.style.display = 'none';
}

function clearError() {
    hideError();
}

function showNoResults() {
    noResults.style.display = 'block';
    document.querySelector('.table-container').style.display = 'none';
}

function hideNoResults() {
    noResults.style.display = 'none';
    document.querySelector('.table-container').style.display = 'block';
}

// Utility functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function truncateText(text, maxLength) {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return `Analyzed on ${date.toLocaleDateString()} at ${date.toLocaleTimeString()}`;
}

function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Export functions for potential external use
window.ThirdPartyTracker = {
    analyzeWebsite,
    clearError
};
