from django.urls import path
from .views import ComparisonView, DecompressionView

urlpatterns = [
    # Route the root URL of the app to our ComparisonView
    path('', ComparisonView.as_view(), name='comparison_view'),
    # Add the new route for decompression
    path('decompress/', DecompressionView.as_view(), name='decompression_view'),
]

