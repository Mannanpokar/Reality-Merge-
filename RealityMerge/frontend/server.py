from http.server import HTTPServer, SimpleHTTPRequestHandler
import os
import mimetypes

class ModelServerHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()

    def do_GET(self):
        print(f"\nReceived GET request for: {self.path}")
        print(f"Looking in directory: {os.getcwd()}")
        
        # Remove leading slash and normalize path
        file_path = self.path.lstrip('/')
        full_path = os.path.join(os.getcwd(), file_path)
        print(f"Full path: {full_path}")
        
        if os.path.exists(full_path):
            print(f"File found: {full_path}")
            
            # Set correct MIME type for .glb files
            if file_path.endswith('.glb'):
                self.send_response(200)
                self.send_header('Content-Type', 'model/gltf-binary')
                self.end_headers()
                with open(full_path, 'rb') as f:
                    self.wfile.write(f.read())
                return
            
            return super().do_GET()
        else:
            print(f"File not found: {full_path}")
            self.send_error(404, f"File not found: {file_path}")
            return

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

if __name__ == '__main__':
    PORT = 8000
    
    # Ensure Models directory exists
    if not os.path.exists('Models'):
        os.makedirs('Models')
        print("Created Models directory")
    
    print("\nServer starting...")
    print("\nCurrent directory structure:")
    for root, dirs, files in os.walk('.'):
        level = root.replace('.', '').count(os.sep)
        indent = ' ' * 4 * level
        print(f"{indent}{os.path.basename(root) or '.'}/")
        subindent = ' ' * 4 * (level + 1)
        for f in files:
            print(f"{subindent}{f}")
    
    print(f"\nModel should be at: {os.path.abspath('Models/avatarmodel.glb')}")
    
    server = HTTPServer(('', PORT), ModelServerHandler)
    print(f"\nServer running at: http://localhost:{PORT}")
    print("Press Ctrl+C to stop")
    
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        server.shutdown()
