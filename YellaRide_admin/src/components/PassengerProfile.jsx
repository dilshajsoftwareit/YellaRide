
import React from "react";
import {
  X, UserRound, Mail, Phone, MapPin, CalendarDays,
  Wallet, CarFront, ShieldCheck, Pencil, Clock3
} from "lucide-react";
import "./PassengerProfile.css";

const formatMoney = value =>
  "₹" + Number(value || 0).toLocaleString("en-IN");

const formatDate = value =>
  value
    ? new Date(value + "T00:00:00").toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "long",
        year: "numeric"
      })
    : "Not available";

export default function PassengerProfile({
  passenger,
  onClose,
  onEdit
}) {
  if (!passenger) return null;

  const status = passenger.status || "Inactive";

  return (
    <div
      className="profile-overlay"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="profile-card"
        role="dialog"
        aria-modal="true"
        aria-label="Passenger profile"
      >
        <header className="profile-header">
          <div>
            <span className="profile-eyebrow">
              YellaRide / Passenger Management
            </span>
            <h2>Passenger Profile</h2>
          </div>
          <button
            type="button"
            className="profile-close"
            onClick={onClose}
            aria-label="Close profile"
          >
            <X size={21} />
          </button>
        </header>

        <div className="profile-hero">
          <div className="profile-avatar">
            {passenger.name?.charAt(0).toUpperCase()}
          </div>

          <div className="profile-hero-details">
            <h3>{passenger.name}</h3>
            <span className="profile-id">{passenger.id}</span>
            <span className={`profile-status profile-${status.toLowerCase()}`}>
              ● {status}
            </span>
          </div>
        </div>

        <div className="profile-stats">
          <div>
            <CarFront size={22} />
            <strong>{passenger.trips || 0}</strong>
            <span>Total Trips</span>
          </div>
          <div>
            <Wallet size={22} />
            <strong>{formatMoney(passenger.wallet)}</strong>
            <span>Wallet Balance</span>
          </div>
          <div>
            <ShieldCheck size={22} />
            <strong>{status}</strong>
            <span>Account Status</span>
          </div>
        </div>

        <div className="profile-section">
          <h4><UserRound size={19} /> Personal Information</h4>

          <div className="profile-details-grid">
            <div>
              <span><UserRound size={15} /> Full Name</span>
              <strong>{passenger.name}</strong>
            </div>
            <div>
              <span><Mail size={15} /> Email Address</span>
              <strong>{passenger.email}</strong>
            </div>
            <div>
              <span><Phone size={15} /> Phone Number</span>
              <strong>+91 {passenger.phone}</strong>
            </div>
            <div>
              <span><MapPin size={15} /> City</span>
              <strong>{passenger.city}</strong>
            </div>
          </div>
        </div>

        <div className="profile-section">
          <h4><Clock3 size={19} /> Account Information</h4>

          <div className="profile-details-grid">
            <div>
              <span><CalendarDays size={15} /> Joined On</span>
              <strong>{formatDate(passenger.joined)}</strong>
            </div>
            <div>
              <span><ShieldCheck size={15} /> Account Type</span>
              <strong>Passenger</strong>
            </div>
          </div>
        </div>

        <footer className="profile-footer">
          <button type="button" className="profile-cancel" onClick={onClose}>
            Close
          </button>
          <button type="button" className="profile-edit" onClick={onEdit}>
            <Pencil size={17} /> Edit Passenger
          </button>
        </footer>
      </section>
    </div>
  );
}
