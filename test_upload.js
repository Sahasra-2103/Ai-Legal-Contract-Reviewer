async function test() {
  const loginRes = await fetch('http://localhost:5000/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'test7@test.com', password: 'password' })
  });
  const user = await loginRes.json();
  
  if (!user.token) {
    console.error('Login failed', user);
    return;
  }
  
  const formData = new FormData();
  formData.append('file', new Blob(['%PDF-1.4 dummy pdf content']), 'dummy.pdf');
  formData.append('title', 'Test PDF');
  
  const uploadRes = await fetch('http://localhost:5000/api/contracts/upload', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + user.token
    },
    body: formData
  });
  
  const result = await uploadRes.json();
  console.log('Upload result:', uploadRes.status, result);
}
test();
