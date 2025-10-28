document.addEventListener('DOMContentLoaded', () => {

    // --- Get DOM Elements ---
    const uploadForm = document.getElementById('upload-form');
    const fileInput = document.getElementById('file-input');
    const submitButton = document.getElementById('submit-button');
    const loader = document.getElementById('loader');
    const resultsSection = document.getElementById('results-section');
    const statsContainer = document.getElementById('stats-container');
    const errorMessage = document.getElementById('error-message');
    
    // Download elements
    const downloadArea = document.getElementById('download-area');
    const downloadShannonBtn = document.getElementById('download-shannon');
    const downloadHuffmanBtn = document.getElementById('download-huffman');

    // Decompress elements
    const decompressForm = document.getElementById('decompress-form');
    const decompressFileInput = document.getElementById('decompress-file-input');
    const decompressButton = document.getElementById('decompress-button');
    const decompressLoader = document.getElementById('decompress-loader');
    const decompressError = document.getElementById('decompress-error');
    const decompressResults = document.getElementById('decompress-results');
    const decompressOutput = document.getElementById('decompress-output');
    const downloadDecompressedBtn = document.getElementById('download-decompressed'); // New Button

    // --- Chart.js ---
    const chartCanvas = document.getElementById('comparison-chart');
    const ctx = chartCanvas.getContext('2d');
    let comparisonChart = null;

    // --- State ---
    let originalTextContent = ''; // Store original text for download
    let shannonCodes = {};
    let huffmanCodes = {};
    let originalFileName = 'compressed'; // Default file name
    let decompressedTextContent = ''; // Store decompressed text
    let decompressedFileName = 'decompressed.txt'; // Default decompressed name

    /**
     * Helper function to get the CSRF token from the cookie
     * @returns {string} The CSRF token
     */
    function getCSRFToken() {
        const csrfTokenInput = document.querySelector('input[name="csrfmiddlewaretoken"]');
        return csrfTokenInput ? csrfTokenInput.value : '';
    }

    // --- Form Submit Handler ---
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const file = fileInput.files[0];
        if (!file) {
            showError('Please select a file first.');
            return;
        }
        // Store filename for downloads
        originalFileName = file.name.split('.').slice(0, -1).join('.') || 'compressed';

        // --- UI Updates: Start Loading ---
        showLoader(true);
        showError(null);
        resultsSection.classList.add('hidden');
        downloadArea.classList.add('hidden'); // Hide download buttons
        
        // --- Read file content *before* sending ---
        // We need to store the text content in JS to build the
        // encoded string for the download feature.
        try {
            originalTextContent = await file.text();
        } catch (readError) {
            console.error('File read error:', readError);
            showError('Could not read the file.');
            showLoader(false);
            return;
        }

        // --- Prepare & Send Data ---
        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await fetch(uploadForm.action, {
                method: 'POST',
                headers: {
                    // Django requires the CSRF token for POST requests
                    'X-CSRFToken': getCSRFToken(),
                    // We don't set Content-Type; the browser does it
                    // correctly for FormData (multipart/form-data)
                },
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                // Handle errors from the server (e.g., 400, 500)
                throw new Error(data.error || 'An unknown error occurred.');
            }

            // --- Success: Store data and Display Results ---
            shannonCodes = data.shannon_codes;
            huffmanCodes = data.huffman_codes;

            renderChart(data);
            updateStats(data);
            resultsSection.classList.remove('hidden');
            downloadArea.classList.remove('hidden'); // Show download buttons

        } catch (error) {
            console.error('Upload error:', error);
            showError(`Error: ${error.message}`);
        } finally {
            // --- UI Updates: Stop Loading ---
            showLoader(false);
        }
    });

    /**
     * Toggles the loading spinner and button state
     * @param {boolean} isLoading - Whether to show the loader
     */
    function showLoader(isLoading) {
        if (isLoading) {
            loader.classList.remove('hidden');
            submitButton.disabled = true;
            submitButton.textContent = 'Comparing...';
        } else {
            loader.classList.add('hidden');
            submitButton.disabled = false;
            submitButton.textContent = 'Compare';
        }
    }

    /**
     * Shows or hides the error message banner
     * @param {string|null} message - The error message to show, or null to hide
     */
    function showError(message) {
        if (message) {
            errorMessage.textContent = message;
            errorMessage.classList.remove('hidden');
        } else {
            errorMessage.classList.add('hidden');
        }
    }

    /**
     * Renders the bar chart with compression data
     * @param {object} data - The response data from the server
     */
    function renderChart(data) {
        // Destroy the old chart instance if it exists
        if (comparisonChart) {
            comparisonChart.destroy();
        }

        comparisonChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Original', 'Shannon–Fano', 'Huffman'],
                datasets: [{
                    label: 'File Size (bytes)',
                    data: [
                        data.original_size, 
                        data.shannon_size, 
                        data.huffman_size
                    ],
                    backgroundColor: [
                        'rgba(255, 99, 132, 0.6)',  // Red
                        'rgba(54, 162, 235, 0.6)', // Blue
                        'rgba(75, 192, 192, 0.6)'  // Green
                    ],
                    borderColor: [
                        'rgba(255, 99, 132, 1)',
                        'rgba(54, 162, 235, 1)',
                        'rgba(75, 192, 192, 1)'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'File Size Comparison',
                        font: { size: 16 }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Size (bytes)'
                        }
                    }
                }
            }
        });
    }

    /**
     * Populates the stats container with detailed numbers
     * @param {object} data - The response data from the server
     */
    function updateStats(data) {
        // Format bytes for readability
        const formatBytes = (bytes) => new Intl.NumberFormat().format(bytes);

        statsContainer.innerHTML = `
            <div class="stat-card">
                <h3>Shannon–Fano</h3>
                <p><span class="label">Compressed Size:</span> ${formatBytes(data.shannon_size)} bytes</p>
                <p><span class="label">Compression Ratio:</span> ${data.ratios.shannon}%</p>
                <p><span class="label">Time Taken:</span> ${data.times.shannon} s</p>
            </div>
            
            <div class="stat-card">
                <h3>Huffman</h3>
                <p><span class="label">Compressed Size:</span> ${formatBytes(data.huffman_size)} bytes</p>
                <p><span class="label">Compression Ratio:</span> ${data.ratios.huffman}%</p>
                <p><span class="label">Time Taken:</span> ${data.times.huffman} s</p>
            </div>
            
            <div class="stat-card">
                <h3>Original</h3>
                <p><span class="label">Original Size:</span> ${formatBytes(data.original_size)} bytes</p>
                <p><span class="label"> </span>&nbsp;</p> <!-- Spacer -->
                <p><span class="label"> </span>&nbsp;</p> <!-- Spacer -->
            </div>
        `;
    }

    // --- Download Logic ---

    /**
     * Encodes text using a provided code map.
     * @param {string} text - The original text.
     * @param {object} codes - The character-to-bit-code map.
     * @returns {string} The encoded bit string.
     */
    function encodeText(text, codes) {
        let encoded = '';
        for (let i = 0; i < text.length; i++) {
            encoded += codes[text[i]];
        }
        return encoded;
        // Note: Using Array.from(text).map() is more correct
        // for multi-byte characters but can be slower.
        // For this app, the simple loop is fine.
    }

    /**
     * Triggers a browser download.
     * @param {string} filename - The desired file name.
     * @param {string} content - The text content of the file.
     * @param {string} mimeType - The MIME type (e.g., 'application/json').
     */
    function triggerDownload(filename, content, mimeType = 'application/json') {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    downloadShannonBtn.addEventListener('click', () => {
        const encodedString = encodeText(originalTextContent, shannonCodes);
        const fileContent = JSON.stringify({
            codes: shannonCodes,
            data: encodedString
        }, null, 2); // Pretty-print JSON
        triggerDownload(`${originalFileName}.shannon.json`, fileContent);
    });

    downloadHuffmanBtn.addEventListener('click', () => {
        const encodedString = encodeText(originalTextContent, huffmanCodes);
        const fileContent = JSON.stringify({
            codes: huffmanCodes,
            data: encodedString
        }, null, 2); // Pretty-print JSON
        triggerDownload(`${originalFileName}.huffman.json`, fileContent);
    });

    // New: Download listener for decompressed text
    downloadDecompressedBtn.addEventListener('click', () => {
        triggerDownload(decompressedFileName, decompressedTextContent, 'text/plain');
    });


    // --- Decompression Logic ---
    decompressForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const file = decompressFileInput.files[0];
        const algorithm = decompressForm.querySelector('input[name="algorithm"]:checked').value;

        if (!file || !algorithm) {
            showDecompressError('Please select a file and an algorithm.');
            return;
        }

        // Set file name for decompressed download
        decompressedFileName = file.name.replace('.json', '')
                                         .replace('.shannon', '')
                                         .replace('.huffman', '') + '.decompressed.txt';

        // --- UI Updates: Start Loading ---
        decompressLoader.classList.remove('hidden');
        decompressError.classList.add('hidden');
        decompressResults.classList.add('hidden');
        decompressButton.disabled = true;

        const formData = new FormData();
        formData.append('file', file);
        formData.append('algorithm', algorithm);
        
        try {
            const response = await fetch('/decompress/', {
                method: 'POST',
                headers: {
                    // CSRF token is needed for this POST
                    'X-CSRFToken': getCSRFToken(),
                },
                body: formData
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'An unknown error occurred.');
            }

            // --- Success: Show decompressed text ---
            decompressedTextContent = data.decompressed_text; // Store text
            decompressOutput.value = decompressedTextContent;
            decompressResults.classList.remove('hidden'); // This shows the textarea AND the download button

        } catch (error) {
            console.error('Decompression error:', error);
            showDecompressError(`Error: ${error.message}`);
        } finally {
            // --- UI Updates: Stop Loading ---
            decompressLoader.classList.add('hidden');
            decompressButton.disabled = false;
        }
    });

    /**
     * Shows or hides the decompress error message banner
     * @param {string|null} message - The error message to show, or null to hide
     */
    function showDecompressError(message) {
        if (message) {
            decompressError.textContent = message;
            decompressError.classList.remove('hidden');
        } else {
            decompressError.classList.add('hidden');
        }
    }

});

