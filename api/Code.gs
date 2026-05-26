/*
 * Asset Auction — Google Apps Script backend
 * ──────────────────────────────────────────
 * This script is the BACKEND. Paste it into Extensions → Apps Script in your
 * Google Sheet, then deploy as a Web App (Execute as: Me, Access: Anyone).
 *
 * REQUIRED SHEET COLUMNS (header row in row 1, sheet named "Lots"):
 *   A  Asset Tag       (primary key, e.g. "AT-001")
 *   B  Serial No.
 *   C  Specification
 *   D  Issues
 *   E  Remarks         (defaults to "no detail" when empty)
 *   F  Photos          (comma-separated URLs)
 *   G  Starting Price  (number, ₱)
 *   H  Current Bid     (number, written by this script — leave blank initially)
 *   I  High Bidder Name
 *   J  High Bidder Email
 *   K  Ends At         (datetime — e.g. 2026-06-01 18:00:00)
 *   L  Bid Count       (number, written by this script)
 *
 * SECOND SHEET (auto-created if missing): "Bids"
 *   A Timestamp | B Lot ID | C Amount | D Bidder Name | E Bidder Email
 *
 * SCRIPT PROPERTIES (Project Settings → Script Properties):
 *   SHARED_SECRET — optional; if set, requests must include the same value.
 *   MIN_INCREMENT — optional; defaults to 100.
 */

const LOTS_SHEET = 'Lots';
const BIDS_SHEET = 'Bids';

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut({ ok: false, error: 'Invalid JSON' });
  }

  const required = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET') || '';
  if (required && body.secret !== required) {
    return jsonOut({ ok: false, error: 'Forbidden' });
  }

  try {
    switch (body.action) {
      case 'listLots': return jsonOut({ ok: true, data: listLots() });
      case 'getLot':   return jsonOut({ ok: true, data: getLot(body.id) });
      case 'listBids': return jsonOut({ ok: true, data: listBids(body.lotId) });
      case 'placeBid': return jsonOut({ ok: true, data: placeBid(body) });
      default:         return jsonOut({ ok: false, error: 'Unknown action' });
    }
  } catch (err) {
    return jsonOut({ ok: false, error: err.message || String(err) });
  }
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getSheet(name) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(name);
  if (!sh && name === BIDS_SHEET) {
    sh = ss.insertSheet(BIDS_SHEET);
    sh.appendRow(['Timestamp', 'Lot ID', 'Amount', 'Bidder Name', 'Bidder Email']);
  }
  if (!sh) throw new Error('Sheet not found: ' + name);
  return sh;
}

function rowToLot(row) {
  const photoEntries = String(row[5] || '')
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Expand each entry: a folder URL becomes many photo URLs, a file URL stays one.
  const photos = [];
  for (var i = 0; i < photoEntries.length; i++) {
    var resolved = resolveDriveEntry(photoEntries[i]);
    for (var j = 0; j < resolved.length; j++) photos.push(resolved[j]);
  }

  return {
    id: String(row[0] || '').trim(),
    serial: String(row[1] || '').trim(),
    specification: String(row[2] || '').trim(),
    issues: String(row[3] || '').trim(),
    remarks: String(row[4] || '').trim() || 'no detail',
    photos: photos,
    startingPrice: Number(row[6]) || 0,
    currentBid: Number(row[7]) || 0,
    highBidderName: String(row[8] || '').trim(),
    highBidderEmail: String(row[9] || '').trim(),
    endsAt: row[10] instanceof Date ? row[10].toISOString() : String(row[10] || ''),
    bidCount: Number(row[11]) || 0,
  };
}

function listLots() {
  const sh = getSheet(LOTS_SHEET);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(2, 1, last - 1, 12).getValues();
  return values
    .filter((r) => r[0])
    .map(rowToLot);
}

function getLot(id) {
  const sh = getSheet(LOTS_SHEET);
  const last = sh.getLastRow();
  if (last < 2) return null;
  const values = sh.getRange(2, 1, last - 1, 12).getValues();
  for (const row of values) {
    if (String(row[0]).trim() === String(id).trim()) return rowToLot(row);
  }
  return null;
}

function findLotRow(id) {
  const sh = getSheet(LOTS_SHEET);
  const last = sh.getLastRow();
  if (last < 2) return null;
  const ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === String(id).trim()) {
      return { sheet: sh, rowIndex: i + 2 };
    }
  }
  return null;
}

function listBids(lotId) {
  const sh = getSheet(BIDS_SHEET);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const values = sh.getRange(2, 1, last - 1, 5).getValues();
  return values
    .filter((r) => String(r[1]).trim() === String(lotId).trim())
    .map((r) => ({
      at: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
      lotId: String(r[1]),
      amount: Number(r[2]),
      bidderName: String(r[3]),
      bidderEmail: String(r[4]),
    }))
    .sort((a, b) => new Date(b.at) - new Date(a.at));
}

function placeBid(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000); // serialise bids — prevents race conditions
  try {
    const found = findLotRow(payload.lotId);
    if (!found) throw new Error('Lot not found');

    const sh = found.sheet;
    const row = sh.getRange(found.rowIndex, 1, 1, 12).getValues()[0];
    const lot = rowToLot(row);

    // Check auction is still open
    const endsAt = new Date(lot.endsAt).getTime();
    if (isFinite(endsAt) && endsAt <= Date.now()) {
      return { lot, accepted: false, reason: 'Auction has ended' };
    }

    const minInc = Number(
      PropertiesService.getScriptProperties().getProperty('MIN_INCREMENT') || '100'
    );
    const current = lot.currentBid > 0 ? lot.currentBid : lot.startingPrice;
    const minNext = current + minInc;

    const amount = Number(payload.amount);
    if (!isFinite(amount) || amount < minNext) {
      return { lot, accepted: false, reason: 'Bid must be at least ₱' + minNext };
    }

    // Write the new high bid back to the lot row
    sh.getRange(found.rowIndex, 8).setValue(amount);                        // H Current Bid
    sh.getRange(found.rowIndex, 9).setValue(payload.bidderName);            // I High Bidder Name
    sh.getRange(found.rowIndex, 10).setValue(payload.bidderEmail);          // J High Bidder Email
    sh.getRange(found.rowIndex, 12).setValue((Number(row[11]) || 0) + 1);   // L Bid Count

    // Append to Bids ledger
    const bidsSheet = getSheet(BIDS_SHEET);
    bidsSheet.appendRow([
      new Date(),
      payload.lotId,
      amount,
      payload.bidderName,
      payload.bidderEmail,
    ]);

    const updated = rowToLot(sh.getRange(found.rowIndex, 1, 1, 12).getValues()[0]);
    return { lot: updated, accepted: true };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Resolves a single entry from the Photos column into an array of renderable
 * image URLs. Three cases:
 *
 *   1. A Drive FOLDER link
 *        https://drive.google.com/drive/folders/FOLDER_ID
 *      → opens the folder via the DriveApp service, lists every image inside,
 *        and returns a thumbnail URL for each. Results are cached for 5 min so
 *        we don't hit Drive on every page load.
 *
 *   2. A Drive FILE link (any of the supported formats below)
 *        https://drive.google.com/file/d/FILE_ID/view
 *        https://drive.google.com/open?id=FILE_ID
 *        https://drive.google.com/uc?id=FILE_ID&export=view
 *        https://drive.google.com/thumbnail?id=FILE_ID
 *      → returns the single thumbnail URL.
 *
 *   3. Any other URL → returned unchanged so external image hosts still work.
 *
 * The folder itself AND every image inside must be shared "Anyone with the link".
 * Setting the folder is enough — sharing inherits to its files by default.
 */
function resolveDriveEntry(url) {
  if (!url) return [];

  // Folder?
  var folderMatch = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch) {
    return listFolderImages(folderMatch[1]);
  }

  // File / single image (Drive or external)
  return [normalizeDriveUrl(url)];
}

function normalizeDriveUrl(url) {
  if (!url) return url;
  if (url.indexOf('drive.google.com') === -1 && url.indexOf('docs.google.com') === -1) {
    return url; // external host, pass through
  }
  var patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/,
  ];
  for (var i = 0; i < patterns.length; i++) {
    var m = url.match(patterns[i]);
    if (m && m[1]) {
      return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1600';
    }
  }
  return url;
}

/**
 * Lists every image file inside a Drive folder by ID and returns thumbnail URLs.
 * Cached for 5 minutes to keep folder reads off the critical request path.
 */
function listFolderImages(folderId) {
  var cache = CacheService.getScriptCache();
  var cacheKey = 'folder:' + folderId;
  var cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) { /* fall through */ }
  }

  var urls = [];
  try {
    var folder = DriveApp.getFolderById(folderId);
    var imageMimeTypes = {
      'image/jpeg': true,
      'image/png': true,
      'image/gif': true,
      'image/webp': true,
      'image/heic': true,
      'image/heif': true,
    };

    // Collect [name, id] so we can sort by filename for stable ordering.
    var entries = [];
    var iter = folder.getFiles();
    while (iter.hasNext()) {
      var f = iter.next();
      if (imageMimeTypes[f.getMimeType()]) {
        entries.push([f.getName(), f.getId()]);
      }
    }
    entries.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });

    for (var i = 0; i < entries.length; i++) {
      urls.push('https://drive.google.com/thumbnail?id=' + entries[i][1] + '&sz=w1600');
    }
  } catch (e) {
    // Folder is private, deleted, or the deploying account can't see it.
    // Return empty so the lot just shows no photos rather than breaking.
    return [];
  }

  // Cache only successful, non-empty results.
  if (urls.length) {
    cache.put(cacheKey, JSON.stringify(urls), 300); // 5 min
  }
  return urls;
}
