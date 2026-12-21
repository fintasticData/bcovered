const fs = require('fs')
const path = require('path')
// Use saved remote dump if present; else parse from stdin args file
const dumpPath = path.join(__dirname, '_remote_v16_extract.json')
