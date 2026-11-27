const fs=require('fs');fs.cpSync('www','dist',{recursive:true});
fs.copyFileSync('node_modules/jszip/dist/jszip.min.js','dist/jszip.min.js');
