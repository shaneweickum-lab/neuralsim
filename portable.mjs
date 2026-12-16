import fs from 'node:fs'
let s=fs.readFileSync('dist/index.html','utf8')
s=s.replace(/<script[^>]+src="([^"]+)"[^>]*><\/script>/,(_,p)=>'<script type="module">'+fs.readFileSync('dist'+p,'utf8').replaceAll('</script','<\\/script')+'</script>').replace(/<link[^>]+href="([^"]+\.css)"[^>]*>/,(_,p)=>'<style>'+fs.readFileSync('dist'+p,'utf8')+'</style>')
fs.writeFileSync('Genesis.html',s)
