const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const cheerio = require('cheerio');
const { URL } = require('url');
const path = require('path');

// Add stealth plugin to avoid detection
puppeteer.use(StealthPlugin());

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Comprehensive tracking patterns
const TRACKING_PATTERNS = {
  'Google Analytics': {
    patterns: [
      /gtag\(['"]config['"],\s*['"]([^'"]+)['"]/g,
      /ga\(['"]create['"],\s*['"]([^'"]+)['"]/g,
      /GoogleAnalyticsObject.*?ga.*?['"]([^'"]+)['"]/g,
      /_gaq\.push.*?['"]([^'"]+)['"]/g,
      /google-analytics\.com\/analytics\.js/g,
      /googletagmanager\.com\/gtag\/js\?id=([^'"&]+)/g
    ],
    type: 'Analytics',
    description: 'Google Analytics tracking'
  },
  'Google Tag Manager': {
    patterns: [
      /GTM-[A-Z0-9]+/g,
      /googletagmanager\.com\/gtm\.js\?id=([^'"&]+)/g
    ],
    type: 'Tag Manager',
    description: 'Google Tag Manager container'
  },
  'Facebook Pixel': {
    patterns: [
      /fbq\(['"]init['"],\s*['"]?(\d+)['"]?/g,
      /facebook\.net\/tr\?id=(\d+)/g,
      /connect\.facebook\.net.*?fbevents\.js/g
    ],
    type: 'Social Media Pixel',
    description: 'Facebook/Meta Pixel tracking'
  },
  'Google Ads': {
    patterns: [
      /AW-\d+/g,
      /googleadservices\.com\/pagead\/conversion/g,
      /gtagSendEvent.*?AW-(\d+)/g
    ],
    type: 'Advertising',
    description: 'Google Ads conversion tracking'
  },
  'LinkedIn Insight Tag': {
    patterns: [
      /_linkedin_data_partner_id\s*=\s*['"](\d+)['"]/g,
      /snap\.licdn\.com\/li\.lms-analytics/g
    ],
    type: 'Social Media Pixel',
    description: 'LinkedIn advertising pixel'
  },
  'Twitter Pixel': {
    patterns: [
      /twq\(['"]init['"],\s*['"]([^'"]+)['"]/g,
      /static\.ads-twitter\.com\/uwt\.js/g
    ],
    type: 'Social Media Pixel',
    description: 'Twitter advertising pixel'
  },
  'Pinterest Tag': {
    patterns: [
      /pintrk\(['"]load['"],\s*['"](\d+)['"]/g,
      /ct\.pinterest\.com.*?v3\.js/g
    ],
    type: 'Social Media Pixel',
    description: 'Pinterest conversion tag'
  },
  'Snapchat Pixel': {
    patterns: [
      /snaptr\(['"]init['"],\s*['"]([^'"]+)['"]/g,
      /tr\.snapchat\.com\/cm\/i/g
    ],
    type: 'Social Media Pixel',
    description: 'Snapchat advertising pixel'
  },
  'TikTok Pixel': {
    patterns: [
      /ttq\.load\(['"]([^'"]+)['"]/g,
      /analytics\.tiktok\.com\/i18n\/pixel/g
    ],
    type: 'Social Media Pixel',
    description: 'TikTok advertising pixel'
  },
  'Hotjar': {
    patterns: [
      /hjid:\s*(\d+)/g,
      /static\.hotjar\.com\/c\/hotjar-/g
    ],
    type: 'Heatmap/Analytics',
    description: 'Hotjar user behavior analytics'
  },
  'Mixpanel': {
    patterns: [
      /mixpanel\.init\(['"]([^'"]+)['"]/g,
      /cdn\.mxpnl\.com\/libs\/mixpanel/g
    ],
    type: 'Analytics',
    description: 'Mixpanel event tracking'
  },
  'Segment': {
    patterns: [
      /analytics\.load\(['"]([^'"]+)['"]/g,
      /cdn\.segment\.com\/analytics\.js/g
    ],
    type: 'Analytics',
    description: 'Segment customer data platform'
  },
  'Adobe Analytics': {
    patterns: [
      /s\.account\s*=\s*['"]([^'"]+)['"]/g,
      /omtrdc\.net.*?\/b\/ss\//g,
      /s_code\.js/g
    ],
    type: 'Analytics',
    description: 'Adobe Analytics tracking'
  },
  'Amplitude': {
    patterns: [
      /amplitude\.getInstance.*?init\(['"]([^'"]+)['"]/g,
      /cdn\.amplitude\.com\/libs/g
    ],
    type: 'Analytics',
    description: 'Amplitude product analytics'
  },
  'Intercom': {
    patterns: [
      /app_id:\s*['"]([^'"]+)['"]/g,
      /widget\.intercom\.io\/widget/g
    ],
    type: 'Customer Support',
    description: 'Intercom messaging platform'
  },
  'Zendesk': {
    patterns: [
      /zE\(['"]webWidget['"],\s*['"]identify['"]/g,
      /static\.zdassets\.com\/ekr\/snippet/g
    ],
    type: 'Customer Support',
    description: 'Zendesk support widget'
  },
  'Drift': {
    patterns: [
      /drift\.load\(['"]([^'"]+)['"]/g,
      /js\.driftt\.com\/include/g
    ],
    type: 'Customer Support',
    description: 'Drift chat widget'
  },
  'Klaviyo': {
    patterns: [
      /klaviyo\.push\(['"]identify['"],.*?['"]([^'"]+)['"]/g,
      /static\.klaviyo\.com\/onsite/g
    ],
    type: 'Email Marketing',
    description: 'Klaviyo email marketing'
  },
  'Mailchimp': {
    patterns: [
      /chimpstatic\.com.*?mc-validate\.js/g,
      /list-manage\.com\/subscribe/g
    ],
    type: 'Email Marketing',
    description: 'Mailchimp email marketing'
  },
  'Criteo': {
    patterns: [
      /criteo_q\.push.*?['"]([^'"]+)['"]/g,
      /static\.criteo\.net\/js/g
    ],
    type: 'Advertising',
    description: 'Criteo retargeting'
  },
  'Bing Ads': {
    patterns: [
      /uetq\.push.*?['"]([^'"]+)['"]/g,
      /bat\.bing\.com\/bat\.js/g
    ],
    type: 'Advertising',
    description: 'Microsoft Bing Ads'
  }
};

// Browser pool for managing Puppeteer instances
class BrowserPool {
  constructor() {
    this.browsers = [];
    this.maxBrowsers = 3;
    this.currentBrowserIndex = 0;
  }

  async getBrowser() {
    if (this.browsers.length < this.maxBrowsers) {
      const browser = await this.createBrowser();
      this.browsers.push(browser);
      return browser;
    }
    
    // Round-robin through existing browsers
    const browser = this.browsers[this.currentBrowserIndex];
    this.currentBrowserIndex = (this.currentBrowserIndex + 1) % this.browsers.length;
    return browser;
  }

  async createBrowser() {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
        '--disable-gpu',
        '--disable-background-networking',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-breakpad',
        '--disable-client-side-phishing-detection',
        '--disable-component-update',
        '--disable-default-apps',
        '--disable-domain-reliability',
        '--disable-extensions',
        '--disable-features=TranslateUI',
        '--disable-hang-monitor',
        '--disable-ipc-flooding-protection',
        '--disable-popup-blocking',
        '--disable-prompt-on-repost',
        '--disable-renderer-backgrounding',
        '--disable-sync',
        '--force-color-profile=srgb',
        '--metrics-recording-only',
        '--no-default-browser-check',
        '--no-first-run',
        '--password-store=basic',
        '--use-mock-keychain',
        '--enable-automation=false',
        '--disable-blink-features=AutomationControlled'
      ],
      ignoreDefaultArgs: ['--enable-automation'],
      defaultViewport: null
    });
    
    return browser;
  }

  async closeAll() {
    await Promise.all(this.browsers.map(browser => browser.close()));
    this.browsers = [];
  }
}

const browserPool = new BrowserPool();

// Cleanup browsers on exit
process.on('exit', () => browserPool.closeAll());
process.on('SIGINT', () => browserPool.closeAll());
process.on('SIGTERM', () => browserPool.closeAll());

// Advanced evasion techniques
function getRandomViewport() {
  const viewports = [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 1536, height: 864 },
    { width: 1440, height: 900 },
    { width: 1280, height: 720 }
  ];
  return viewports[Math.floor(Math.random() * viewports.length)];
}

function getRandomUserAgent() {
  const userAgents = [
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2.1 Safari/605.1.15',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:122.0) Gecko/20100101 Firefox/122.0',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'
  ];
  return userAgents[Math.floor(Math.random() * userAgents.length)];
}

// Helper function to extract domain from URL
function getDomainFromUrl(url) {
  try {
    const urlObj = new URL(url.startsWith('//') ? 'https:' + url : url.startsWith('/') ? 'https://example.com' + url : url);
    return urlObj.hostname;
  } catch {
    return 'unknown';
  }
}

// Function to classify external scripts
function classifyExternalScript(url) {
  const domain = getDomainFromUrl(url).toLowerCase();
  
  // Known CDNs and their purposes
  const cdnClassifications = {
    'googleapis.com': 'Google Services',
    'gstatic.com': 'Google Static Assets',
    'googletagmanager.com': 'Tag Manager',
    'google-analytics.com': 'Analytics',
    'googleadservices.com': 'Advertising',
    'doubleclick.net': 'Advertising',
    'facebook.net': 'Social Media',
    'connect.facebook.net': 'Social Media',
    'platform.twitter.com': 'Social Media',
    'platform.linkedin.com': 'Social Media',
    'static.ads-twitter.com': 'Social Media',
    'snap.licdn.com': 'Social Media',
    'bat.bing.com': 'Advertising',
    'cdn.jsdelivr.net': 'CDN',
    'unpkg.com': 'CDN',
    'cdnjs.cloudflare.com': 'CDN',
    'ajax.googleapis.com': 'CDN',
    'code.jquery.com': 'CDN',
    'maxcdn.bootstrapcdn.com': 'CDN',
    'stackpath.bootstrapcdn.com': 'CDN',
    'use.fontawesome.com': 'Fonts/Icons',
    'fonts.googleapis.com': 'Fonts',
    'fonts.gstatic.com': 'Fonts',
    'static.hotjar.com': 'Analytics',
    'widget.intercom.io': 'Customer Support',
    'js.stripe.com': 'Payment Processing',
    'checkout.stripe.com': 'Payment Processing',
    'js.braintreegateway.com': 'Payment Processing',
    'assets.braintreegateway.com': 'Payment Processing'
  };
  
  for (const [cdnDomain, category] of Object.entries(cdnClassifications)) {
    if (domain.includes(cdnDomain)) {
      return {
        category: category,
        purpose: 'known'
      };
    }
  }
  
  // Generic classification based on common patterns
  if (url.includes('analytics') || url.includes('tracking')) {
    return { category: 'Analytics', purpose: 'inferred' };
  }
  if (url.includes('ads') || url.includes('advertising')) {
    return { category: 'Advertising', purpose: 'inferred' };
  }
  if (url.includes('social') || url.includes('widget')) {
    return { category: 'Social Media', purpose: 'inferred' };
  }
  if (url.includes('cdn') || url.includes('static')) {
    return { category: 'CDN', purpose: 'inferred' };
  }
  
  return { category: 'External Script', purpose: 'unknown' };
}

// Function to add realistic delays and mouse movements
async function addHumanBehavior(page) {
  // Random delay to simulate reading time
  await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 1000));
  
  // Simulate mouse movements
  const viewport = page.viewport();
  if (viewport) {
    const x = Math.random() * viewport.width;
    const y = Math.random() * viewport.height;
    await page.mouse.move(x, y);
  }
  
  // Random scroll
  await page.evaluate(() => {
    window.scrollBy(0, Math.random() * 500);
  });
}

// Main browser-based analysis function
async function analyzeWebsite(url) {
  let browser = null;
  let page = null;
  
  try {
    // Validate URL
    const parsedUrl = new URL(url);
    console.log(`🚀 Browser analyzing: ${url}`);
    
    // Get browser from pool
    browser = await browserPool.getBrowser();
    page = await browser.newPage();
    
    // Configure page with advanced evasion
    await setupPageEvasion(page);
    
    // Try browser-based analysis
    const result = await attemptBrowserAnalysis(page, url);
    
    return result;
    
  } catch (error) {
    console.error('Browser analysis error:', error.message);
    return {
      success: false,
      error: `Browser analysis failed: ${error.message}`,
      blockType: 'browser_error',
      url: url,
      suggestion: 'The browser encountered an error while analyzing the website.'
    };
  } finally {
    if (page) {
      await page.close().catch(console.error);
    }
    // Don't close browser - it's managed by the pool
  }
}

// Setup page with advanced evasion techniques
async function setupPageEvasion(page) {
  // Set random viewport
  const viewport = getRandomViewport();
  await page.setViewport(viewport);
  
  // Set random user agent
  await page.setUserAgent(getRandomUserAgent());
  
  // Override webdriver detection
  await page.evaluateOnNewDocument(() => {
    // Remove webdriver property
    delete navigator.__proto__.webdriver;
    
    // Override the plugins property
    Object.defineProperty(navigator, 'plugins', {
      get: () => [1, 2, 3, 4, 5]
    });
    
    // Override the languages property
    Object.defineProperty(navigator, 'languages', {
      get: () => ['en-US', 'en']
    });
    
    // Override chrome property
    Object.defineProperty(navigator, 'webdriver', {
      get: () => undefined
    });
  });
  
  // Set extra headers
  await page.setExtraHTTPHeaders({
    'Accept-Language': 'en-US,en;q=0.9',
    'Accept-Encoding': 'gzip, deflate, br',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.9'
  });
}

// Browser-based analysis
async function attemptBrowserAnalysis(page, url) {
  try {
    console.log(`🌐 Loading ${url} in real browser...`);
    
    // Navigate to the page
    const response = await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: 30000
    });
    
    if (!response.ok()) {
      const status = response.status();
      return {
        success: false,
        error: `HTTP ${status}: Website returned error status`,
        blockType: status === 403 ? 'forbidden' : 'http_error',
        url: url,
        suggestion: status === 403 ? 'The website is blocking access.' : 'The website returned an error.'
      };
    }
    
    console.log(`✅ Page loaded successfully`);
    
    // Add human-like behavior
    await addHumanBehavior(page);
    
    // Wait for dynamic content to load
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    // Extract page content and network requests
    const html = await page.content();
    const networkRequests = await page.evaluate(() => {
      // Get all script elements
      const scripts = Array.from(document.querySelectorAll('script'));
      return scripts.map(script => ({
        src: script.src,
        content: script.src ? null : script.innerHTML
      })).filter(script => script.src || script.content);
    });
    
    console.log(`📊 Found ${networkRequests.length} scripts`);
    
    // Process the content
    const result = await processBrowserContent(url, html, networkRequests);
    
    return {
      ...result,
      success: true,
      method: 'browser'
    };
    
  } catch (error) {
    console.error(`❌ Browser analysis failed:`, error.message);
    
    // Check if it's a navigation error (blocked)
    if (error.message.includes('ERR_BLOCKED_BY_CLIENT') || error.message.includes('ERR_BLOCKED_BY_RESPONSE')) {
      return {
        success: false,
        error: 'Website blocked the browser request',
        blockType: 'browser_blocked',
        url: url,
        suggestion: 'The website is actively blocking browser automation. This may be advanced bot protection.'
      };
    }
    
    if (error.message.includes('Timeout') || error.message.includes('timeout')) {
      return {
        success: false,
        error: 'Website took too long to respond',
        blockType: 'timeout',
        url: url,
        suggestion: 'The website is taking too long to load. It may be slow or having issues.'
      };
    }
    
    throw error;
  }
}

// Function to process browser content with enhanced network request analysis
async function processBrowserContent(url, html, networkRequests) {
  try {
    const parsedUrl = new URL(url);
    const $ = cheerio.load(html);
    
    // Combine all script content from both HTML and network requests
    let allScriptContent = '';
    const externalScripts = [];
    const allScriptDetails = new Map(); // Store detailed info about scripts
    
    // Process network requests from browser
    networkRequests.forEach(request => {
      if (request.src) {
        if (!externalScripts.includes(request.src)) {
          externalScripts.push(request.src);
          allScriptDetails.set(request.src, {
            url: request.src,
            domain: getDomainFromUrl(request.src),
            type: 'external',
            hasContent: !!request.content,
            contentLength: request.content ? request.content.length : 0
          });
        }
        allScriptContent += `/* External script: ${request.src} */\n`;
      }
      if (request.content) {
        allScriptContent += request.content + '\n';
      }
    });
    
    // Also get any additional scripts from HTML that might have been missed
    $('script').each((i, elem) => {
      const scriptContent = $(elem).html();
      const src = $(elem).attr('src');
      
      if (src && !externalScripts.includes(src)) {
        externalScripts.push(src);
        allScriptDetails.set(src, {
          url: src,
          domain: getDomainFromUrl(src),
          type: 'external',
          hasContent: false,
          contentLength: 0
        });
        allScriptContent += `/* Additional external script: ${src} */\n`;
      }
      
      if (scriptContent && !allScriptContent.includes(scriptContent)) {
        allScriptContent += scriptContent + '\n';
        
        // Track inline scripts too
        if (!src) {
          const inlineKey = `inline-${i}`;
          allScriptDetails.set(inlineKey, {
            url: 'Inline Script',
            domain: parsedUrl.hostname,
            type: 'inline',
            hasContent: true,
            contentLength: scriptContent.length
          });
        }
      }
    });
    
    // Get pixel/tracking images
    const trackingImages = [];
    $('img, iframe, noscript img').each((i, elem) => {
      const src = $(elem).attr('src');
      if (src && (src.includes('facebook.com/tr') || src.includes('google-analytics.com/collect') || 
                  src.includes('doubleclick.net') || src.includes('bing.com/tr') || 
                  src.includes('linkedin.com/') || src.includes('twitter.com/') || 
                  src.includes('pinterest.com/') || src.includes('snapchat.com/'))) {
        trackingImages.push(src);
      }
    });
    
    // Analyze content for tracking codes
    const foundTrackers = [];
    
    for (const [trackerName, config] of Object.entries(TRACKING_PATTERNS)) {
      const matches = new Set();
      
      config.patterns.forEach(pattern => {
        // Search in script content
        let match;
        const regex = new RegExp(pattern.source, pattern.flags);
        while ((match = regex.exec(allScriptContent)) !== null) {
          if (match[1]) {
            matches.add(match[1]);
          } else if (match[0]) {
            matches.add(match[0]);
          }
        }
        
        // Search in external script URLs
        externalScripts.forEach(scriptUrl => {
          const urlMatch = regex.exec(scriptUrl);
          if (urlMatch) {
            if (urlMatch[1]) {
              matches.add(urlMatch[1]);
            } else if (urlMatch[0]) {
              matches.add(urlMatch[0]);
            }
          }
        });
      });
      
      if (matches.size > 0) {
        foundTrackers.push({
          name: trackerName,
          type: config.type,
          description: config.description,
          ids: Array.from(matches),
          count: matches.size
        });
      }
    }
    
    // Add tracking images as separate entries
    trackingImages.forEach(imgSrc => {
      let trackerName = 'Unknown Pixel';
      let type = 'Pixel';
      
      if (imgSrc.includes('facebook.com')) {
        trackerName = 'Facebook Pixel (Image)';
        type = 'Social Media Pixel';
      } else if (imgSrc.includes('google-analytics.com')) {
        trackerName = 'Google Analytics (Image)';
        type = 'Analytics';
      } else if (imgSrc.includes('doubleclick.net')) {
        trackerName = 'Google DoubleClick';
        type = 'Advertising';
      } else if (imgSrc.includes('bing.com')) {
        trackerName = 'Bing Ads (Image)';
        type = 'Advertising';
      } else if (imgSrc.includes('linkedin.com')) {
        trackerName = 'LinkedIn Insight Tag (Image)';
        type = 'Social Media Pixel';
      } else if (imgSrc.includes('twitter.com')) {
        trackerName = 'Twitter Pixel (Image)';
        type = 'Social Media Pixel';
      } else if (imgSrc.includes('pinterest.com')) {
        trackerName = 'Pinterest Tag (Image)';
        type = 'Social Media Pixel';
      } else if (imgSrc.includes('snapchat.com')) {
        trackerName = 'Snapchat Pixel (Image)';
        type = 'Social Media Pixel';
      }
      
      foundTrackers.push({
        name: trackerName,
        type: type,
        description: 'Image-based tracking pixel',
        ids: [imgSrc],
        count: 1
      });
    });
    
    // Add external scripts as separate filterable entries
    const processedScripts = new Set();
    externalScripts.forEach((scriptUrl, index) => {
      if (!processedScripts.has(scriptUrl) && scriptUrl !== 'Inline Script') {
        processedScripts.add(scriptUrl);
        const classification = classifyExternalScript(scriptUrl);
        const domain = getDomainFromUrl(scriptUrl);
        
        // Skip scripts from the same domain (first-party scripts)
        if (domain !== parsedUrl.hostname && domain !== 'unknown') {
          foundTrackers.push({
            name: `${domain} Script`,
            type: classification.category,
            description: `External script from ${domain}`,
            ids: [scriptUrl],
            count: 1,
            isExternalScript: true,
            domain: domain,
            purpose: classification.purpose
          });
        }
      }
    });
    
    // Add inline scripts summary if there are any
    const inlineScripts = Array.from(allScriptDetails.values()).filter(script => script.type === 'inline');
    if (inlineScripts.length > 0) {
      const totalInlineSize = inlineScripts.reduce((sum, script) => sum + script.contentLength, 0);
      foundTrackers.push({
        name: `Inline Scripts (${inlineScripts.length})`,
        type: 'Inline Scripts',
        description: `${inlineScripts.length} inline scripts (${Math.round(totalInlineSize / 1024)}KB total)`,
        ids: [`${inlineScripts.length} inline scripts`],
        count: inlineScripts.length,
        isInlineScript: true
      });
    }
    
    return {
      url: url,
      domain: parsedUrl.hostname,
      trackers: foundTrackers,
      totalTrackers: foundTrackers.filter(t => !t.isExternalScript && !t.isInlineScript).length,
      totalExternalScripts: externalScripts.length,
      totalInlineScripts: inlineScripts.length,
      totalAllItems: foundTrackers.length,
      analyzedAt: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('Browser content analysis error:', error);
    return {
      success: false,
      error: error.message,
      url: url
    };
  }
}

// Function to process website content and extract tracking codes
async function processWebsiteContent(url, html) {
  try {
    const parsedUrl = new URL(url);
    const $ = cheerio.load(html);
    
    // Extract all script tags and their content
    let allScriptContent = '';
    
    // Get inline scripts
    $('script').each((i, elem) => {
      const scriptContent = $(elem).html();
      if (scriptContent) {
        allScriptContent += scriptContent + '\n';
      }
    });
    
    // Get external script sources
    const externalScripts = [];
    $('script[src]').each((i, elem) => {
      const src = $(elem).attr('src');
      if (src) {
        externalScripts.push(src);
        allScriptContent += `/* External script: ${src} */\n`;
      }
    });
    
    // Get pixel/tracking images
    const trackingImages = [];
    $('img, iframe, noscript img').each((i, elem) => {
      const src = $(elem).attr('src');
      if (src && (src.includes('facebook.com/tr') || src.includes('google-analytics.com/collect') || 
                  src.includes('doubleclick.net') || src.includes('bing.com/tr'))) {
        trackingImages.push(src);
      }
    });
    
    // Analyze content for tracking codes
    const foundTrackers = [];
    
    for (const [trackerName, config] of Object.entries(TRACKING_PATTERNS)) {
      const matches = new Set();
      
      config.patterns.forEach(pattern => {
        // Search in script content
        let match;
        const regex = new RegExp(pattern.source, pattern.flags);
        while ((match = regex.exec(allScriptContent)) !== null) {
          if (match[1]) {
            matches.add(match[1]);
          } else if (match[0]) {
            matches.add(match[0]);
          }
        }
        
        // Search in external script URLs
        externalScripts.forEach(scriptUrl => {
          const urlMatch = regex.exec(scriptUrl);
          if (urlMatch) {
            if (urlMatch[1]) {
              matches.add(urlMatch[1]);
            } else if (urlMatch[0]) {
              matches.add(urlMatch[0]);
            }
          }
        });
      });
      
      if (matches.size > 0) {
        foundTrackers.push({
          name: trackerName,
          type: config.type,
          description: config.description,
          ids: Array.from(matches),
          count: matches.size
        });
      }
    }
    
    // Add tracking images as separate entries
    trackingImages.forEach(imgSrc => {
      let trackerName = 'Unknown Pixel';
      let type = 'Pixel';
      
      if (imgSrc.includes('facebook.com')) {
        trackerName = 'Facebook Pixel (Image)';
        type = 'Social Media Pixel';
      } else if (imgSrc.includes('google-analytics.com')) {
        trackerName = 'Google Analytics (Image)';
        type = 'Analytics';
      } else if (imgSrc.includes('doubleclick.net')) {
        trackerName = 'Google DoubleClick';
        type = 'Advertising';
      } else if (imgSrc.includes('bing.com')) {
        trackerName = 'Bing Ads (Image)';
        type = 'Advertising';
      }
      
      foundTrackers.push({
        name: trackerName,
        type: type,
        description: 'Image-based tracking pixel',
        ids: [imgSrc],
        count: 1
      });
    });
    
    return {
      success: true,
      url: url,
      domain: parsedUrl.hostname,
      trackers: foundTrackers,
      totalTrackers: foundTrackers.length,
      externalScripts: externalScripts.length,
      analyzedAt: new Date().toISOString()
    };
    
  } catch (error) {
    console.error('Analysis error:', error);
    return {
      success: false,
      error: error.message,
      url: url
    };
  }
}

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.post('/api/analyze', async (req, res) => {
  const { url } = req.body;
  
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }
  
  try {
    const result = await analyzeWebsite(url);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to analyze website' });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`🚀 Third-party Script Tracker running on http://localhost:${PORT}`);
  console.log('📊 Ready to analyze websites for tracking scripts and pixels!');
});

module.exports = app;
