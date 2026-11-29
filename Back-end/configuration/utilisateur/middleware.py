import re


class NormalizePathMiddleware:
    """
    Middleware normalisant les chemins d'URL avec doubles slashes
    (ex: //api/auth/signup/ -> /api/auth/signup/) pour éviter les faux 404.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if "//" in request.path_info:
            request.path_info = re.sub(r"/+", "/", request.path_info)
        return self.get_response(request)
