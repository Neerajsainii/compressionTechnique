import time
import heapq
from collections import Counter

# Node for the Huffman Tree
class _HuffmanNode:
    def __init__(self, char, freq):
        self.char = char
        self.freq = freq
        self.left = None
        self.right = None

    # Comparison method for the priority queue (heap)
    def __lt__(self, other):
        return self.freq < other.freq

def _build_huffman_codes(node, current_code, codes):
    """
    Recursive helper to traverse the tree and build codes.
    """
    if node is None:
        return

    # If it's a leaf node, we've found a character
    if node.char is not None:
        codes[node.char] = current_code
        return

    # Recurse left (0) and right (1)
    _build_huffman_codes(node.left, current_code + "0", codes)
    _build_huffman_codes(node.right, current_code + "1", codes)

def huffman_encode(text):
    """
    Performs Huffman encoding on the input text.
    
    Returns a dictionary containing:
    - 'encoded_string': The bit string of the encoded text.
    - 'codes': The dictionary mapping characters to their binary codes.
    - 'size_bytes': The size of the encoded string in bytes.
    - 'time_taken': The time taken to perform the encoding.
    """
    start_time = time.perf_counter()

    if not text:
        return {
            'encoded_string': '',
            'codes': {},
            'size_bytes': 0,
            'time_taken': 0
        }

    # 1. Calculate frequencies
    frequencies = Counter(text)

    # 2. Build the priority queue
    priority_queue = []
    for char, freq in frequencies.items():
        heapq.heappush(priority_queue, _HuffmanNode(char, freq))

    # Handle single-character case
    if len(priority_queue) == 1:
        node = heapq.heappop(priority_queue)
        codes = {node.char: '0'}
    else:
        # 3. Build the Huffman Tree
        while len(priority_queue) > 1:
            # Pop the two nodes with the lowest frequency
            left = heapq.heappop(priority_queue)
            right = heapq.heappop(priority_queue)

            # Create a new internal node
            merged_freq = left.freq + right.freq
            merged_node = _HuffmanNode(None, merged_freq)
            merged_node.left = left
            merged_node.right = right

            # Push the new node back into the queue
            heapq.heappush(priority_queue, merged_node)

        # 4. Build the code dictionary
        # The last node in the queue is the root
        root = heapq.heappop(priority_queue)
        codes = {}
        _build_huffman_codes(root, "", codes)

    # 5. Generate the encoded string
    encoded_string = ''.join(codes[char] for char in text)
    
    end_time = time.perf_counter()

    # Calculate size in bytes (rounding up)
    size_bits = len(encoded_string)
    size_bytes = (size_bits + 7) // 8

    return {
        'encoded_string': encoded_string,
        'codes': codes,
        'size_bytes': size_bytes,
        'time_taken': end_time - start_time
    }

def huffman_decode(encoded_string, codes):
    """
    Decodes a bit string using the provided Huffman codes.

    Returns the decoded text.
    """
    if not encoded_string:
        return ""
        
    # Invert the codes map for faster lookup
    # { '00': 'a', '01': 'b', ... }
    inverted_codes = {v: k for k, v in codes.items()}
    
    decoded_text = []
    current_code = ""
    
    for bit in encoded_string:
        current_code += bit
        if current_code in inverted_codes:
            decoded_text.append(inverted_codes[current_code])
            current_code = ""
            
    return "".join(decoded_text)

