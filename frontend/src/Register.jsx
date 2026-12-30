import { useState } from "react";
import { getApiError } from "./Api";

function Register({ onRegisterSuccess, onLoginClick }) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();

    setLoading(true);
    setMessage("");
    setSuccess(false);

    try {
      const response = await fetch("http://localhost:8080/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fullName,
          email,
          password,
        }),
      });

      if (!response.ok) {
        throw new Error(await getApiError(response, "Registration failed"));
      }

      setMessage("Registration successful! Please login.");
      setSuccess(true);

      if (onRegisterSuccess) {
        onRegisterSuccess();
      }
    } catch (error) {
      console.error("Registration error:", error);
      setMessage(error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-logo">A</div>
          <h1>Assessify</h1>
          <p>AI-Powered Assessment Generator</p>
        </div>

        <div className="auth-heading">
          <h2>Create Account</h2>
          <p>Register to start creating AI-powered assessments.</p>
        </div>

        <form onSubmit={handleRegister} className="auth-form">
          <div className="auth-input-group">
            <label>Full Name</label>
            <input
              type="text"
              placeholder="Enter your full name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div className="auth-input-group">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="auth-input-group">
            <label>Password</label>

            <div className="auth-password-wrapper">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
              />

              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            <small style={{ color: "#8992a5", fontSize: "12px" }}>
              Password must contain at least 8 characters.
            </small>
          </div>

          {message && (
            <div className={`auth-message ${success ? "success" : "error"}`}>
              {message}
            </div>
          )}

          <button type="submit" className="auth-submit-btn" disabled={loading}>
            {loading ? "Creating Account..." : "Create Account →"}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            Already have an account?
            <button type="button" onClick={onLoginClick}>
              Sign In
            </button>
          </p>
        </div>

        <div className="auth-bottom-text">
          Secure Registration • AI Assessment Generator
        </div>
      </div>
    </div>
  );
}

export default Register;
