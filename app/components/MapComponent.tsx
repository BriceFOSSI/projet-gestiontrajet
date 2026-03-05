import React from "react";
import { StyleSheet, View, Platform } from "react-native";
// import { Config } from "../config/env";

interface Position {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
}

interface MapComponentProps {
  positions: Position[];
}

export default function MapComponent({ positions }: MapComponentProps) {
  // Render different components based on platform
//   if (Platform.OS === 'web') {
    // return <WebMap positions={positions} />;
//   } else {
    // return <MobileMap positions={positions} />;
//   }
}