// XHR exposes bytes sent by the browser. Fetch does not expose upload progress.
export function transferRentalDocument(path, file, accessToken, onBytes) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const url = new URL('/storage/v1/object/rental-documents/' + encodedPath, import.meta.env.VITE_SUPABASE_URL);
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    request.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_ANON_KEY);
    request.setRequestHeader('Authorization', 'Bearer ' + accessToken);
    request.setRequestHeader('Content-Type', file.type);
    request.upload.onprogress = (event) => onBytes(Math.min(file.size, event.loaded));
    request.onerror = () => reject(new Error('Connection interrupted. Check your connection and retry the upload.'));
    request.onabort = () => reject(new Error('Upload interrupted. Please try again.'));
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        onBytes(file.size);
        resolve();
      } else {
        reject(new Error('The file could not be uploaded. Please retry.'));
      }
    };
    request.send(file);
  });
}
