import React, { useEffect } from "react";
import { useRouter } from "expo-router";

export default function AuthFollowedCategoriesRoute() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/settings");
  }, [router]);
  return null;
}

