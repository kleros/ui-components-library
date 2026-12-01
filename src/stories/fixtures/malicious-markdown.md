# Malicious markdown fixture

<script>alert('xss-md-script')</script>

<img src="x" onerror="alert('xss-md-onerror')">

[click me](javascript:alert('xss-md-link'))

<iframe src="https://evil.example/frame"></iframe>

![tracking pixel](https://evil.example/pixel.png)
