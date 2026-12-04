const app = require('./server');

const PORT = 5001; // Test on port 5001 to avoid conflicting with active servers

async function runTests() {
  await app.initDatabase();
  const server = app.listen(PORT, async () => {
    console.log(`\n=================================================`);
    console.log(`🧪 Running Comprehensive DevScribe API Test Suite`);
    console.log(`=================================================\n`);

    const BASE_URL = `http://localhost:${PORT}/api`;
    let passed = 0;
    let failed = 0;

    async function test(name, fn) {
      try {
        await fn();
        console.log(`✅ PASS: ${name}`);
        passed++;
      } catch (err) {
        console.error(`❌ FAIL: ${name} ->`, err.message);
        failed++;
      }
    }

    try {
      // 1. Health Check
      await test('GET /api/health returns status ok', async () => {
        const res = await fetch(`${BASE_URL}/health`);
        const data = await res.json();
        if (data.status !== 'ok') throw new Error('Health check status was not ok');
      });

      // 2. Strict Email Validation Test
      await test('POST /api/auth/send-otp rejects invalid email format', async () => {
        const res = await fetch(`${BASE_URL}/auth/send-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Priya Sharma',
            email: 'notanemail',
            password: 'StrongPassword123!'
          })
        });
        if (res.status !== 400) throw new Error(`Expected 400 Bad Request, got ${res.status}`);
      });

      // 3. Strict Password Validation Test
      await test('POST /api/auth/send-otp rejects weak password', async () => {
        const res = await fetch(`${BASE_URL}/auth/send-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Priya Sharma',
            email: 'valid@example.com',
            password: 'weak'
          })
        });
        if (res.status !== 400) throw new Error(`Expected 400 Bad Request for weak password, got ${res.status}`);
      });

      // 4. Send OTP Verification Code
      const testEmail = `priya_${Date.now()}@devscribe.io`;
      let generatedOtp = null;

      await test('POST /api/auth/send-otp generates 6-digit OTP', async () => {
        const res = await fetch(`${BASE_URL}/auth/send-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Priya Sharma',
            email: testEmail,
            password: 'StrongPassword123!'
          })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Send OTP failed');
        if (!data.otp || data.otp.length !== 6) throw new Error('Did not return valid 6-digit OTP');
        generatedOtp = data.otp;
      });

      // 5. Verify OTP and Register Account
      let userToken = null;
      await test('POST /api/auth/verify-otp creates user with custom DP and returns JWT', async () => {
        const res = await fetch(`${BASE_URL}/auth/verify-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Priya Sharma',
            email: testEmail,
            password: 'StrongPassword123!',
            otp: generatedOtp,
            avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
          })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Verify OTP failed');
        if (!data.token) throw new Error('No JWT token returned');
        if (data.user.email !== testEmail.toLowerCase()) throw new Error('User email does not match');
        userToken = data.token;
      });

      // 6. Duplicate Registration Prevention
      await test('POST /api/auth/send-otp prevents duplicate email registration', async () => {
        const res = await fetch(`${BASE_URL}/auth/send-otp`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'Priya Sharma',
            email: testEmail,
            password: 'StrongPassword123!'
          })
        });
        if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
      });

      // 7. User Login with Verified Account
      await test('POST /api/auth/login authenticates newly verified user', async () => {
        const res = await fetch(`${BASE_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: testEmail,
            password: 'StrongPassword123!'
          })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Login failed');
        if (!data.token) throw new Error('Login did not return token');
      });

      // 8. Kanak Demo Account Login
      await test('POST /api/auth/login authenticates Kanak demo credentials', async () => {
        const res = await fetch(`${BASE_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: 'kanak@devscribe.io',
            password: 'password123'
          })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Kanak demo login failed');
      });

      // 9. Create Blog API
      let createdPostId = null;
      await test('POST /api/posts creates new blog post', async () => {
        const res = await fetch(`${BASE_URL}/posts`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${userToken}`
          },
          body: JSON.stringify({
            title: 'Testing Scalable Microservices with Node.js',
            category: 'Architecture',
            tags: ['NodeJS', 'Microservices', 'Testing'],
            excerpt: 'How to reliably verify distributed backend services in automated CI/CD pipelines.',
            content: 'Detailed breakdown of integration testing strategies and mocking message queues.',
            status: 'published'
          })
        });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || 'Create post failed');
        if (!data.post || !data.post.id) throw new Error('No post returned');
        createdPostId = data.post.id;
      });

      // 10. Get All Posts
      await test('GET /api/posts retrieves blog posts', async () => {
        const res = await fetch(`${BASE_URL}/posts`);
        const data = await res.json();
        if (!data.success) throw new Error('Failed to retrieve posts');
        if (!Array.isArray(data.posts) || data.posts.length === 0) throw new Error('No posts returned in array');
      });

      // 11. Add Reaction
      await test('POST /api/posts/:id/react adds a fire reaction', async () => {
        const res = await fetch(`${BASE_URL}/posts/${createdPostId}/react`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reaction: 'fire' })
        });
        const data = await res.json();
        if (!data.success) throw new Error('Reaction failed');
        if (data.reactions.fire < 1) throw new Error('Reaction count did not increment');
      });

      // 12. Add Comment
      await test('POST /api/posts/:id/comments adds discussion comment', async () => {
        const res = await fetch(`${BASE_URL}/posts/${createdPostId}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            author: 'Priya Sharma',
            text: 'Great breakdown of distributed testing patterns!'
          })
        });
        const data = await res.json();
        if (!data.success) throw new Error('Comment failed');
        if (!data.comments || data.comments.length === 0) throw new Error('Comment was not recorded');
      });

      // 13. Security: Unauthenticated POST /api/posts is rejected (401)
      await test('POST /api/posts rejects unauthenticated requests with 401', async () => {
        const res = await fetch(`${BASE_URL}/posts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: 'Unauthorized Test Post',
            content: 'Should not be stored without authentication.'
          })
        });
        if (res.status !== 401) throw new Error(`Expected 401 Unauthorized, got ${res.status}`);
      });

      // 14. Security: GET /api/auth/me returns user without passwordHash
      await test('GET /api/auth/me hides passwordHash from response', async () => {
        const res = await fetch(`${BASE_URL}/auth/me`, {
          headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const data = await res.json();
        if (!data.success || !data.user) throw new Error('Failed to fetch /auth/me');
        if ('passwordHash' in data.user) throw new Error('Security breach: passwordHash exposed!');
      });

      // 15. Security: NoSQL injection operator payload rejected
      await test('POST /api/auth/login blocks NoSQL operator injection payload', async () => {
        const res = await fetch(`${BASE_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: { $ne: '' },
            password: { $ne: '' }
          })
        });
        if (res.status !== 400) throw new Error(`Expected 400 Bad Request, got ${res.status}`);
      });

      // 16. Individual Blog Details endpoint (GET /api/posts/:id increments views)
      await test('GET /api/posts/:id retrieves individual blog details and increments views', async () => {
        const res = await fetch(`${BASE_URL}/posts/${createdPostId}`);
        const data = await res.json();
        if (!data.success || !data.post) throw new Error('Failed to fetch single blog details');
        if (data.post.id !== createdPostId) throw new Error('Returned post ID mismatch');
        if (data.post.views < 1) throw new Error('Views did not increment');
      });

      // 17. Blog details HTML page serves properly
      await test('GET /blog.html serves individual blog details page', async () => {
        const res = await fetch(`http://localhost:${PORT}/blog.html?id=${createdPostId}`);
        const html = await res.text();
        if (res.status !== 200) throw new Error(`Expected 200 OK, got ${res.status}`);
        if (!html.includes('blog-detail-root')) throw new Error('blog.html missing blog-detail-root');
      });

      // 18. Update Blog Post (PUT /api/posts/:id)
      await test('PUT /api/posts/:id updates blog title, category, and content', async () => {
        const res = await fetch(`${BASE_URL}/posts/${createdPostId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${userToken}`
          },
          body: JSON.stringify({
            title: 'Updated: Resilient Node.js Microservices',
            category: 'System Design',
            content: 'Updated architecture notes covering circuit breakers and retries.'
          })
        });
        const data = await res.json();
        if (!data.success || !data.post) throw new Error(data.message || 'Update post failed');
        if (data.post.title !== 'Updated: Resilient Node.js Microservices') throw new Error('Title did not update');
        if (data.post.category !== 'System Design') throw new Error('Category did not update');
      });

      // 19. Filter Blogs by Category & Search Query
      await test('GET /api/posts supports ?category= and ?search= database filters', async () => {
        const res = await fetch(`${BASE_URL}/posts?category=System%20Design&search=Resilient`);
        const data = await res.json();
        if (!data.success || !Array.isArray(data.posts)) throw new Error('Filter query failed');
        const found = data.posts.some((p) => p.id === createdPostId);
        if (!found) throw new Error('Updated post not found via category + search filters');
      });

      // 20. Private Dashboard Route Protection: Unauthenticated /api/posts/my & /api/dashboard/posts rejected
      await test('GET /api/posts/my and /api/dashboard/posts reject unauthenticated requests with 401', async () => {
        const res1 = await fetch(`${BASE_URL}/posts/my`);
        const res2 = await fetch(`${BASE_URL}/dashboard/posts`);
        if (res1.status !== 401 || res2.status !== 401) {
          throw new Error(`Expected 401 on private dashboard routes, got ${res1.status} and ${res2.status}`);
        }
      });

      // 21. Dashboard Isolation: Returns ONLY the logged-in user's blogs (excludes other authors)
      await test('GET /api/posts/my returns ONLY logged-in user posts', async () => {
        const res = await fetch(`${BASE_URL}/posts/my`, {
          headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const data = await res.json();
        if (!data.success || !Array.isArray(data.posts)) throw new Error('Failed to fetch user dashboard posts');
        if (data.posts.length !== 1 || data.posts[0].id !== createdPostId) {
          throw new Error(`Expected only 1 post owned by Priya, got ${data.posts.length}`);
        }
      });

      // 22. User Profile Update (PUT /api/auth/profile)
      await test('PUT /api/auth/profile updates user bio and handle securely', async () => {
        const res = await fetch(`${BASE_URL}/auth/profile`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${userToken}`
          },
          body: JSON.stringify({
            handle: 'priya_builds',
            bio: 'Distributed systems engineer & technical writer.'
          })
        });
        const data = await res.json();
        if (!data.success || !data.user) throw new Error(data.message || 'Profile update failed');
        if (data.user.handle !== '@priya_builds') throw new Error('Handle did not update');
      });

      // 23. Delete Post & Verify 404 Afterwards
      await test('DELETE /api/posts/:id removes post and subsequent GET returns 404', async () => {
        const res = await fetch(`${BASE_URL}/posts/${createdPostId}`, {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const data = await res.json();
        if (!data.success) throw new Error('Delete post failed');

        const verifyRes = await fetch(`${BASE_URL}/posts/${createdPostId}`);
        if (verifyRes.status !== 404) throw new Error(`Expected 404 after deletion, got ${verifyRes.status}`);
      });

      // 24. Logout invalidates JWT session on server
      await test('POST /api/auth/logout revokes JWT token and blocks subsequent /auth/me', async () => {
        const logoutRes = await fetch(`${BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${userToken}` }
        });
        const logoutData = await logoutRes.json();
        if (!logoutData.success) throw new Error('Logout endpoint failed');

        const meRes = await fetch(`${BASE_URL}/auth/me`, {
          headers: { 'Authorization': `Bearer ${userToken}` }
        });
        if (meRes.status !== 401) throw new Error(`Expected 401 after logout, got ${meRes.status}`);
      });

    } finally {
      server.close(() => {
        console.log(`\n=================================================`);
        console.log(`🎯 Test Results: ${passed} Passed, ${failed} Failed`);
        console.log(`=================================================\n`);
        process.exit(failed > 0 ? 1 : 0);
      });
    }
  });
}

runTests();
