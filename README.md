# 🔍 Third-Party Script Tracker

A comprehensive web application for analyzing websites to identify and track third-party scripts, pixels, analytics codes, and marketing IDs. Built with Node.js, Express, and modern web technologies.

![Third-Party Script Tracker](https://img.shields.io/badge/Status-Ready-brightgreen) ![Node.js](https://img.shields.io/badge/Node.js-18+-green) ![License](https://img.shields.io/badge/License-MIT-blue)

## ✨ Features

### 🎯 Comprehensive Tracking Detection
- **Analytics Platforms**: Google Analytics, Adobe Analytics, Mixpanel, Amplitude, Segment
- **Advertising Networks**: Google Ads, Facebook Pixel, LinkedIn, Twitter, Pinterest, TikTok, Snapchat, Bing Ads, Criteo
- **Tag Management**: Google Tag Manager
- **User Behavior**: Hotjar heatmaps and session recordings
- **Customer Support**: Intercom, Zendesk, Drift chat widgets
- **Email Marketing**: Klaviyo, Mailchimp
- **And many more tracking technologies**

### 🖥️ Modern User Interface
- Clean, responsive design that works on all devices
- Real-time analysis with loading indicators
- Interactive data table with sorting and filtering
- Search functionality across all tracker data
- Color-coded tracker types for easy identification

### 📊 Rich Data Analysis
- Detailed tracker information with descriptions
- ID extraction for all detected tracking codes
- Count of detected instances per tracker
- External script enumeration
- Timestamp tracking for analysis history

### 🔧 Advanced Functionality
- URL validation and protocol handling
- Error handling with user-friendly messages
- Sortable table columns (name, type, description, count)
- Filter by tracker type
- Search across tracker names, types, descriptions, and IDs

## 🚀 Quick Start

### Prerequisites
- Node.js 16+ installed on your system
- npm or yarn package manager

### Installation

1. **Clone or navigate to the project directory**:
   ```bash
   cd third-party-script-tracker
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the application**:
   ```bash
   npm start
   ```

4. **Open your browser** and go to:
   ```
   http://localhost:3000
   ```

### Development Mode

For development with auto-reload:
```bash
npm run dev
```

## 📖 Usage

1. **Enter a Website URL**: Input any website URL in the form (protocol optional - https:// will be added automatically)

2. **Analyze**: Click the "Analyze" button to start the tracking analysis

3. **View Results**: The application will display:
   - Total number of trackers found
   - Number of external scripts detected
   - Detailed table with all tracking information

4. **Filter and Search**:
   - Use the type filter dropdown to show only specific tracker types
   - Use the search box to find specific trackers, IDs, or descriptions
   - Click column headers to sort the results

5. **Examine Details**: Each tracker shows:
   - Tracker name and type
   - Description of what it does
   - Count of instances found
   - All detected IDs or tracking codes

## 🔍 Supported Tracking Technologies

### Analytics & Measurement
- **Google Analytics** (Universal Analytics, GA4)
- **Adobe Analytics** (Omniture)
- **Mixpanel** event tracking
- **Amplitude** product analytics
- **Segment** customer data platform

### Advertising & Marketing
- **Google Ads** conversion tracking
- **Facebook/Meta Pixel**
- **LinkedIn Insight Tag**
- **Twitter Pixel**
- **Pinterest Conversion Tag**
- **TikTok Pixel**
- **Snapchat Pixel**
- **Microsoft Bing Ads**
- **Criteo** retargeting

### Tag Management
- **Google Tag Manager** containers

### User Experience & Support
- **Hotjar** heatmaps and recordings
- **Intercom** messaging
- **Zendesk** support widgets
- **Drift** chat widgets

### Email Marketing
- **Klaviyo** email marketing
- **Mailchimp** marketing automation

## 🛠️ Technical Architecture

### Backend (Node.js/Express)
- **Web Scraping**: Uses Axios and Cheerio to fetch and parse website content
- **Pattern Matching**: Advanced regex patterns to identify tracking codes
- **API Design**: RESTful API with proper error handling
- **CORS Support**: Enabled for cross-origin requests

### Frontend (Vanilla JavaScript)
- **Modern ES6+**: Async/await, arrow functions, destructuring
- **Responsive Design**: CSS Grid and Flexbox for all screen sizes
- **Interactive UI**: Dynamic table rendering, sorting, filtering
- **Error Handling**: User-friendly error messages and retry mechanisms

### Key Components
- **Pattern Database**: Comprehensive regex patterns for all major tracking platforms
- **Content Analysis**: Parses both inline scripts and external script sources
- **Data Processing**: Extracts and deduplicates tracking IDs and codes
- **UI Components**: Modular JavaScript functions for different UI sections

## 📁 Project Structure

```
third-party-script-tracker/
├── package.json              # Dependencies and scripts
├── server.js                 # Main Express server
├── README.md                 # This file
└── public/                   # Frontend files
    ├── index.html            # Main HTML interface
    ├── styles.css            # CSS styling
    └── script.js             # Frontend JavaScript
```

## 🔧 Configuration

### Environment Variables
- `PORT`: Server port (default: 3000)

### Timeout Settings
- Analysis timeout: 10 seconds per website
- Network timeout: 10 seconds for HTTP requests

## 🚦 API Endpoints

### POST /api/analyze
Analyzes a website for tracking scripts and pixels.

**Request Body**:
```json
{
  "url": "https://example.com"
}
```

**Response**:
```json
{
  "success": true,
  "url": "https://example.com",
  "domain": "example.com",
  "trackers": [...],
  "totalTrackers": 5,
  "externalScripts": 12,
  "analyzedAt": "2024-01-01T12:00:00.000Z"
}
```

### GET /api/health
Health check endpoint.

**Response**:
```json
{
  "status": "OK",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

## 🔒 Privacy & Security

- **No Data Storage**: The application doesn't store analyzed websites or results
- **Client-Side Processing**: All filtering and sorting happens in the browser
- **Secure Headers**: Standard security headers included
- **Input Validation**: URL validation and sanitization

## 🎨 Customization

### Adding New Trackers
To add support for new tracking technologies, edit the `TRACKING_PATTERNS` object in `server.js`:

```javascript
'New Tracker Name': {
  patterns: [
    /pattern1/g,
    /pattern2/g
  ],
  type: 'Analytics',
  description: 'Description of what this tracker does'
}
```

### Styling
Modify `public/styles.css` to customize the appearance. The CSS uses CSS custom properties (variables) for easy theming.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🙋‍♂️ Support

If you encounter any issues or have questions:
1. Check the browser console for error messages
2. Ensure the target website is accessible
3. Verify your internet connection
4. Try with a different website to isolate the issue

## 🔮 Future Enhancements

- Export results to CSV/JSON
- Historical tracking analysis
- Batch URL processing
- Advanced filtering options
- Performance metrics
- Dark mode theme
- Docker containerization

---

**Built with ❤️ for digital privacy and transparency**
