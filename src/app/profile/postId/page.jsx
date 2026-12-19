"use client";

import { supabaseClient } from "@/lib/supabase/client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

const supabase = supabaseClient(); // create once, outside the component

const Page = () => {
  const params = useParams();
  const profileId = params.userId; // the person whose page we're looking at

  const [currentUserId, setCurrentUserId] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [followers, setFollowers] = useState([]); // people who follow them
  const [following, setFollowing] = useState([]); // people they follow

  const getUserProfile = async () => {
    const { data } = await supabase
      .from("profile")
      .select("*, posts(*)")
      .eq("id", profileId)
      .single();
    setUserProfile(data);
  };

  const getCurrentUser = async () => {
    const { data } = await supabase.auth.getUser();
    setCurrentUserId(data.user?.id ?? null);
  };

  const getFollows = async () => {
    const { data } = await supabase
      .from("follow")
      .select("followingUserId, followedUserId")
      .or(`followingUserId.eq.${profileId},followedUserId.eq.${profileId}`);

    setFollowers(data.filter((f) => f.followedUserId === profileId));
    setFollowing(data.filter((f) => f.followingUserId === profileId));
  };

  useEffect(() => {
    getCurrentUser();
    getUserProfile();
    getFollows();
  }, [profileId]);

  const isMe = currentUserId === profileId;

  // Am I in their followers list?
  const amIFollowing = followers.some((f) => f.followingUserId === currentUserId);

  const toggleFollow = async () => {
    if (!currentUserId) return; // not logged in

    if (amIFollowing) {
      // UNFOLLOW: delete the row "me → them"
      await supabase
        .from("follow")
        .delete()
        .eq("followingUserId", currentUserId)
        .eq("followedUserId", profileId);
    } else {
      // FOLLOW: add the row "me → them"
      await supabase.from("follow").insert({
        followingUserId: currentUserId,
        followedUserId: profileId,
      });
    }

    getFollows(); // reload the numbers so the screen updates
  };

  return (
    <div>
      <h1>PROFILE PAGE</h1>
      <div>{userProfile?.username}</div>
      <div>Followers: {followers.length}</div>
      <div>Following: {following.length}</div>

      {!isMe && (
        <button onClick={toggleFollow}>
          {amIFollowing ? "Unfollow" : "Follow"}
        </button>
      )}
    </div>
  );
};

export default Page;
