import time
from collections import Counter

def _build_shannon_fano_codes(sorted_freqs, codes):
    """
    Recursive helper function to build the Shannon-Fano codes.
    """
    if len(sorted_freqs) <= 1:
        return

    # 1. Find the split point
    # We want to split the list into two parts with roughly equal total frequency
    total_freq = sum(freq for char, freq in sorted_freqs)
    split_index = 0
    current_freq = 0
    min_diff = total_freq

    for i, (char, freq) in enumerate(sorted_freqs):
        current_freq += freq
        # Difference between the two halves
        diff = abs(current_freq - (total_freq - current_freq))
        
        if diff < min_diff:
            min_diff = diff
            split_index = i + 1
        else:
            # The difference started growing, so the previous split was optimal
            break

    # If the loop finished without finding a good split (e.g., one very frequent char)
    # ensure we at least split off the first element.
    if split_index == 0 and len(sorted_freqs) > 1:
        split_index = 1
    elif split_index == len(sorted_freqs):
        split_index = len(sorted_freqs) - 1


    # 2. Assign '0' to the top part, '1' to the bottom part
    part1 = sorted_freqs[:split_index]
    part2 = sorted_freqs[split_index:]

    for char, freq in part1:
        codes[char] += '0'
    
    for char, freq in part2:
        codes[char] += '1'

    # 3. Recurse
    _build_shannon_fano_codes(part1, codes)
    _build_shannon_fano_codes(part2, codes)

def shannon_fano_encode(text):
    """
    Performs Shannon-Fano encoding on the input text.
    
    Returns a dictionary containing:
    - 'encoded_string': The bit string of the encoded text.
    - 'codes': The dictionary mapping characters to their binary codes.
    - 'size_bytes': The size of the encoded string in bytes.
    - 'time_taken': The time taken to perform the encoding.
    """
    start_time = time.perf_counter()

    # 1. Calculate frequencies
    if not text:
        return {
            'encoded_string': '',
            'codes': {},
            'size_bytes': 0,
            'time_taken': 0
        }

    frequencies = Counter(text)
    # Sort by frequency, descending
    sorted_freqs = sorted(frequencies.items(), key=lambda item: item[1], reverse=True)

    # 2. Build the codes recursively
    codes = {char: '' for char, freq in sorted_freqs}
    
    # Handle single-character case
    if len(sorted_freqs) == 1:
         codes[sorted_freqs[0][0]] = '0'
    else:
        _build_shannon_fano_codes(sorted_freqs, codes)

    # 3. Generate the encoded string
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

def shannon_fano_decode(encoded_string, codes):
    """
    Decodes a bit string using the provided Shannon-Fano codes.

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

