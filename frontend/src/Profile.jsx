import { useEffect, useState } from "react";
import { apiFetch, getApiError } from "./Api";

const PROFILE_URL = "http://localhost:8080/api/profile";

function Profile() {
  const [profile, setProfile] = useState(null);

  const [fullName, setFullName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch profile
  const fetchProfile = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch(PROFILE_URL);

      if (!response.ok) {
        throw new Error("Unable to load profile.");
      }

      const data = await response.json();

      setProfile(data);
      setFullName(data.fullName);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (active) {
        await fetchProfile();
      }
    };
    Promise.resolve().then(load);
    return () => {
      active = false;
    };
  }, []);

  // Update profile
  const handleUpdateProfile = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiFetch(`${PROFILE_URL}/update`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fullName }),
      });

      if (!response.ok) {
        throw new Error(await getApiError(response, "Unable to update profile."));
      }

      const data = await response.json();

      setProfile(data);
      setFullName(data.fullName);
      setSuccess("Profile updated successfully!");
      window.dispatchEvent(new Event("profile-updated"));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Change password
  const handleChangePassword = async (e) => {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiFetch(`${PROFILE_URL}/change-password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      if (!response.ok) {
        throw new Error(
          await getApiError(response, "Unable to change password."),
        );
      }

      const message = await response.text();

      setSuccess(message);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="loading-message">Loading profile...</div>;
  }

  return (
    <div className="generator-container profile-page">
      <div className="generator-heading">
        <h2>My Profile</h2>
        <p>View and manage your account information.</p>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="saved-message">✅ {success}</div>}

      {profile && (
        <>
          <div className="generator-card">
            <h3>Personal Information</h3>

            <form onSubmit={handleUpdateProfile}>
              <div className="form-group">
                <label>User ID</label>
                <input value={profile.id} disabled />
              </div>

              <div className="form-group">
                <label>Full Name</label>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Email Address</label>
                <input value={profile.email} disabled />
              </div>

              <div className="form-group">
                <label>Role</label>
                <input value={profile.role} disabled />
              </div>

              <button type="submit" className="save-button" disabled={saving}>
                {saving ? "Updating..." : "Update Profile"}
              </button>
            </form>
          </div>

          <div className="generator-card">
            <h3>Change Password</h3>

            <form onSubmit={handleChangePassword}>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>

              <button type="submit" className="save-button" disabled={saving}>
                {saving ? "Changing..." : "Change Password"}
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

export default Profile;
