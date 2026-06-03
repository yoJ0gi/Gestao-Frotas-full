from django.contrib import admin
from django.urls import path, include
from rest_framework.authtoken.views import obtain_auth_token
from django.views.static import serve
from django.conf import settings
import os

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('api.urls')),
    path('api/login/', obtain_auth_token, name='api_token_auth'),
    path('', serve, {'document_root': os.path.join(settings.BASE_DIR.parent, 'Frontend'), 'path': 'login.html'}),
    path('<path:path>', serve, {'document_root': os.path.join(settings.BASE_DIR.parent, 'Frontend')}),
]
