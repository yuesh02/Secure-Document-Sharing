const fs = require('node:fs')
const https = require('node:https')
const http = require('node:http')
const local = __dirname + '/../backend/.local/'
const host = '127.0.0.1'
const port = 8443

if (process.argv[2] === 'pair') {
  const request = https.request({
    host, port, path: '/agent/pair', method: 'POST',
    ca: fs.readFileSync(local + 'printer.pem'),
    headers: {'Content-Type': 'application/json'}
  }, response => {
    if (response.statusCode !== 200) {
      response.resume()
      process.exitCode = 1
    } else response.pipe(process.stdout)
  })
  request.setTimeout(15000, () => request.destroy(new Error('Pairing timed out')))
  process.stdin.pipe(request)
} else {
  const server = https.createServer({
    pfx: fs.readFileSync(local + 'printer.p12'),
    passphrase: fs.readFileSync(0,'utf8').trim()
  }, (req, res) => {
    if (req.method !== 'POST' || !/^\/agent\/(pair|status|claim|jobs\/[a-f0-9-]{36}\/result)$/.test(req.url)) {
      res.writeHead(404).end()
      return
    }
    const upstream = http.request({
      host, port: Number(process.argv[2]), method: 'POST', path: req.url,
      headers: {...req.headers, host: host + ':' + process.argv[2]}
    }, reply => {
      res.writeHead(reply.statusCode, reply.headers)
      reply.on('error', () => res.destroy()).pipe(res)
    })
    upstream.on('error', () => {
      if (!res.headersSent) res.writeHead(502).end()
      else res.destroy()
    })
    req.pipe(upstream)
  })
  server.listen(port, host)
}
