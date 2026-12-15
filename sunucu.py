# ArdLab yerel sunucusu: önbelleği kapatır (her yenilemede en güncel dosyalar gelir)
# ve sadece bu bilgisayardan erişilir (127.0.0.1).
# Kullanım:  python sunucu.py   ->  http://localhost:5500
import http.server, functools, os

class OnbelleksizIstekci(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, must-revalidate')
        super().end_headers()

    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
                      '.html': 'text/html; charset=utf-8', '.md': 'text/plain; charset=utf-8'}

if __name__ == '__main__':
    klasor = os.path.dirname(os.path.abspath(__file__))
    istekci = functools.partial(OnbelleksizIstekci, directory=klasor)
    with http.server.ThreadingHTTPServer(('127.0.0.1', 5500), istekci) as sunucu:
        print('ArdLab çalışıyor: http://localhost:5500  (durdurmak için Ctrl+C)')
        sunucu.serve_forever()
