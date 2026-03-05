import React from "react";
import { StyleSheet, View } from "react-native";

interface Position {
  id: number;
  latitude: number;
  longitude: number;
  timestamp: string;
}

interface WebMapProps {
  positions: Position[];
}

export default function WebMap({ positions }: WebMapProps) {
  const getCenter = () => {
    if (positions.length === 0) {
      return { lat: 45.5017, lng: -73.5673 };
    }
    return {
      lat: positions[0].latitude,
      lng: positions[0].longitude
    };
  };

  const center = getCenter();
  const googleMapsUrl = `https://www.google.com/maps/embed/v1/view?key=AIzaSyBQ3wKxNz7RCn8yicZHBls8kPwMrq6Uv3A&center=${center.lat},${center.lng}&zoom=14`;

  return (
    <View style={styles.container}>
      <iframe
        width="100%"
        height="100%"
        style={styles.map}
        src={googleMapsUrl}
        allowFullScreen
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { border: 0 }
});