import { MapPin } from "lucide-react";
import type { Profile } from "../types";

export function CharacterCard({ profile }: { profile?: Profile }) {
  return <section className="panel character">
    <div className="profile-cover"><div className="avatar" aria-hidden="true">AM</div></div>
    <div className="profile-body">
      <div className="profile-name"><h2>{profile?.name || "Alex Morgan"}</h2><span>AI</span></div>
      {profile && <>
        <p className="location"><MapPin size={14} /> {profile.city}, {profile.country} · {profile.age}</p>
        <p className="profile-bio">{profile.bio}</p>
        <div className="tags">{profile.interests.map((interest) => <span key={interest}>{interest}</span>)}</div>
        <details><summary>Alex’s friends</summary><ul>{profile.friends.map((friend) => <li key={friend.name}><strong>{friend.name}</strong> · {friend.relationship} · {friend.description}</li>)}</ul></details>
      </>}
    </div>
  </section>;
}
