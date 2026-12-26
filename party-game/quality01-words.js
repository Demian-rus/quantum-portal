'use strict';
// Unicode words: letters (including marks) and numbers. Only a genuine interior
// hyphen is a compound boundary; punctuation, apostrophes, standalone dashes,
// underscores, slash and whitespace separate tokens. NFKC handles compatibility
// glyphs (including the nonbreaking hyphen). Zero-width controls may not join words.
const QuipQualityWords=(()=>{
 const words=text=>String(text).normalize('NFKC').match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:[-\u2010][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu)||[];
 const ordinary=form=>form==='word'||form==='phrase'||form==='idiom';
 const count=text=>words(text).length;
 const normalizedCompound=t=>t.normalize('NFKC').toLowerCase().replace(/\u2010/g,'-');
 const compounds=text=>words(text).filter(w=>/[-\u2010]/u.test(w)).map(normalizedCompound);
 return Object.freeze({words,count,ordinary,compounds,normalizedCompound});
})();
if(typeof module!=='undefined'&&module.exports)module.exports=QuipQualityWords;
