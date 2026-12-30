import { useEffect, useState } from "react";
import { apiFetch, getApiError } from "./Api";

function UserManagement() {
  const [users, setUsers] = useState([]);
  const [selectedRoles, setSelectedRoles] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedUser, setSelectedUser] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Fetch all users
  const fetchUsers = async () => {
    setLoading(true);
    setError("");

    try {
      const response = await apiFetch("http://localhost:8080/api/admin/users");

      if (!response.ok) {
        throw new Error(await getApiError(response, "Unable to fetch users."));
      }

      const data = await response.json();

      setUsers(data);

      const roles = {};

      data.forEach((user) => {
        roles[user.id] = user.role;
      });

      setSelectedRoles(roles);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        fetchUsers();
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Handle role selection
  const handleRoleChange = (userId, role) => {
    setSelectedRoles((previousRoles) => ({
      ...previousRoles,
      [userId]: role,
    }));
  };

  // Update user role
  const handleUpdateRole = async (userId) => {
    const newRole = selectedRoles[userId];

    setError("");
    setSuccess("");

    try {
      const response = await apiFetch(
        `http://localhost:8080/api/admin/users/${userId}/role`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            role: newRole,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(
          await getApiError(response, "Unable to update user role."),
        );
      }

      setSuccess("User role updated successfully!");

      await fetchUsers();
    } catch (err) {
      setError(err.message || "Unable to update user role.");
    }
  };

  // View individual user details
  const handleViewUser = async (userId) => {
    setError("");
    setSuccess("");

    try {
      const response = await apiFetch(
        `http://localhost:8080/api/admin/users/${userId}`,
      );

      if (!response.ok) {
        throw new Error(
          await getApiError(response, "Unable to fetch user details."),
        );
      }

      const data = await response.json();

      setSelectedUser(data);
    } catch (err) {
      setError(err.message || "Unable to fetch user details.");
    }
  };

  // Delete user
  const handleDeleteUser = async (userId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this user?",
    );

    if (!confirmDelete) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await apiFetch(
        `http://localhost:8080/api/admin/users/${userId}`,
        {
          method: "DELETE",
        },
      );

      if (!response.ok) {
        throw new Error(await getApiError(response, "Unable to delete user."));
      }

      setSuccess("User deleted successfully!");

      if (selectedUser?.id === userId) {
        setSelectedUser(null);
      }

      await fetchUsers();
    } catch (err) {
      setError(err.message || "Unable to delete user.");
    }
  };

  // Search users
  const filteredUsers = users.filter((user) => {
    const search = searchTerm.toLowerCase();

    return (
      user.fullName?.toLowerCase().includes(search) ||
      user.email?.toLowerCase().includes(search) ||
      user.role?.toLowerCase().includes(search)
    );
  });

  if (loading) {
    return (
      <div className="user-management">
        <h2>User Management</h2>
        <p>Loading users...</p>
      </div>
    );
  }

  return (
    <div className="user-management">
      {/* Page Heading */}
      <div className="user-management-heading">
        <div>
          <h2>User Management</h2>
          <p>Manage registered users and their roles.</p>
        </div>

        <button className="generate-button" onClick={fetchUsers}>
          Refresh Users
        </button>
      </div>

      {/* Messages */}
      {error && <div className="error-message">{error}</div>}

      {success && <div className="success-message">{success}</div>}

      {/* Total Users */}
      <div className="user-management-summary">
        <h3>Total Registered Users: {users.length}</h3>
      </div>

      {/* Search */}
      <div className="user-search-container">
        <input
          type="text"
          placeholder="Search by name, email or role..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Users Table */}
      <div className="user-table-container">
        <table className="user-management-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Full Name</th>
              <th>Email</th>
              <th>Current Role</th>
              <th>Change Role</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan="6" className="no-users">
                  No users found.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>{user.id}</td>

                  <td>{user.fullName}</td>

                  <td>{user.email}</td>

                  <td>
                    <span
                      className={
                        user.role === "ADMIN"
                          ? "role-badge admin-role"
                          : "role-badge user-role"
                      }
                    >
                      {user.role}
                    </span>
                  </td>

                  <td>
                    <select
                      value={selectedRoles[user.id] || user.role}
                      onChange={(e) =>
                        handleRoleChange(user.id, e.target.value)
                      }
                    >
                      <option value="USER">USER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>

                    <button
                      className="update-role-button"
                      onClick={() => handleUpdateRole(user.id)}
                      disabled={selectedRoles[user.id] === user.role}
                    >
                      Update
                    </button>
                  </td>

                  <td>
                    <button
                      className="view-user-button"
                      onClick={() => handleViewUser(user.id)}
                    >
                      View
                    </button>

                    <button
                      className="delete-user-button"
                      onClick={() => handleDeleteUser(user.id)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* User Details Popup */}
      {selectedUser && (
        <div className="user-modal-overlay">
          <div className="user-details-modal">
            <div className="user-modal-header">
              <h2>User Details</h2>

              <button
                className="close-modal-button"
                onClick={() => setSelectedUser(null)}
              >
                ×
              </button>
            </div>

            <div className="user-details-content">
              <div className="user-details-avatar">
                {selectedUser.fullName
                  ? selectedUser.fullName.charAt(0).toUpperCase()
                  : "U"}
              </div>

              <div className="user-detail-row">
                <strong>User ID</strong>
                <span>{selectedUser.id}</span>
              </div>

              <div className="user-detail-row">
                <strong>Full Name</strong>
                <span>{selectedUser.fullName || "Not available"}</span>
              </div>

              <div className="user-detail-row">
                <strong>Email</strong>
                <span>{selectedUser.email}</span>
              </div>

              <div className="user-detail-row">
                <strong>Role</strong>
                <span
                  className={
                    selectedUser.role === "ADMIN"
                      ? "role-badge admin-role"
                      : "role-badge user-role"
                  }
                >
                  {selectedUser.role}
                </span>
              </div>
            </div>

            <div className="user-modal-footer">
              <button
                className="generate-button"
                onClick={() => setSelectedUser(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UserManagement;
