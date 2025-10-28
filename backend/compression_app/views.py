from django.shortcuts import render
from django.views import View
from django.http import JsonResponse, HttpRequest
import json
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator

# Import our algorithm functions
from .algorithms.shannon_fano import shannon_fano_encode, shannon_fano_decode
from .algorithms.huffman import huffman_encode, huffman_decode

class ComparisonView(View):
    """
    Handles both rendering the page (GET) and processing
    the file upload (POST).
    """

    def get(self, request: HttpRequest):
        """
        Renders the main index.html template.
        """
        return render(request, 'index.html')

    def post(self, request: HttpRequest):
        """
        Handles the file upload and returns compression stats.
        """
        if 'file' not in request.FILES:
            return JsonResponse({'error': 'No file uploaded'}, status=400)

        file = request.FILES['file']
        
        # Read file content. Assuming UTF-8.
        try:
            # Read as bytes first to get original size
            file_bytes = file.read()
            original_size = len(file_bytes)
            
            # Decode for processing
            text = file_bytes.decode('utf-8')
        except UnicodeDecodeError:
             return JsonResponse({'error': 'File is not valid UTF-8 text'}, status=400)
        except Exception as e:
            return JsonResponse({'error': f'Error reading file: {e}'}, status=500)

        if original_size == 0:
            return JsonResponse({'error': 'File is empty'}, status=400)

        # Run algorithms
        try:
            shannon_results = shannon_fano_encode(text)
            huffman_results = huffman_encode(text)
        except Exception as e:
            return JsonResponse({'error': f'Error during compression: {e}'}, status=500)

        # Prepare response data
        shannon_size = shannon_results['size_bytes']
        huffman_size = huffman_results['size_bytes']

        def calculate_ratio(compressed_size, original_size):
            if original_size == 0:
                return 0
            return round((1 - (compressed_size / original_size)) * 100, 2)

        response_data = {
            "original_size": original_size,
            "shannon_size": shannon_size,
            "huffman_size": huffman_size,
            "ratios": {
                "shannon": calculate_ratio(shannon_size, original_size),
                "huffman": calculate_ratio(huffman_size, original_size)
            },
            "times": {
                "shannon": round(shannon_results['time_taken'], 6),
                "huffman": round(huffman_results['time_taken'], 6)
            },
            # Add the code maps to the response
            "shannon_codes": shannon_results['codes'],
            "huffman_codes": huffman_results['codes']
        }

        return JsonResponse(response_data)

# We use csrf_exempt for this simple API endpoint for easier JS interaction.
# In a production app, you'd use standard CSRF handling.
@method_decorator(csrf_exempt, name='dispatch')
class DecompressionView(View):
    """
    Handles POST requests for decompression.
    Expects a JSON file with 'codes' and 'data' (the bit string).
    """
    
    def post(self, request: HttpRequest):
        if 'file' not in request.FILES:
            return JsonResponse({'error': 'No file uploaded'}, status=400)
            
        if 'algorithm' not in request.POST:
             return JsonResponse({'error': 'No algorithm specified'}, status=400)

        file = request.FILES['file']
        algorithm = request.POST.get('algorithm')

        try:
            # Read the JSON file content
            content = file.read().decode('utf-8')
            data = json.loads(content)
            
            if 'codes' not in data or 'data' not in data:
                 return JsonResponse({'error': 'Invalid file format. Expected {"codes": {...}, "data": "..."}'}, status=400)
            
            codes = data['codes']
            encoded_string = data['data']
            
            decompressed_text = ""
            if algorithm == 'shannon':
                decompressed_text = shannon_fano_decode(encoded_string, codes)
            elif algorithm == 'huffman':
                decompressed_text = huffman_decode(encoded_string, codes)
            else:
                 return JsonResponse({'error': 'Invalid algorithm specified'}, status=400)

            return JsonResponse({'decompressed_text': decompressed_text})

        except json.JSONDecodeError:
            return JsonResponse({'error': 'File is not valid JSON'}, status=400)
        except Exception as e:
            return JsonResponse({'error': f'Error during decompression: {e}'}, status=500)

