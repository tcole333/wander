// The slow layers are cut into the same metal as the terrain. Only releases with the matching
// assets compile their samplers. With names and marks, all three additional samplers fit WebGL 2.
import type { DataArrayTexture, DataTexture, Vector3 } from 'three';

export interface ThematicUniforms {
  groundPool: { value: DataArrayTexture };
  groundIndex: { value: DataArrayTexture };
  groundLayers: { value: Vector3 };
  groundDetail: { value: number };
}
export interface SettlementUniforms {
  inhabitedField: { value: DataTexture };
  inhabitedLayers: { value: Vector3 };
}

export const THEMATIC_PARS = /* glsl */ `
uniform highp sampler2DArray groundPool;
uniform highp usampler2DArray groundIndex;
uniform vec3 groundLayers;
uniform float groundDetail;

// id, distance to edge, and either biome number or distance to the range's spine.
vec3 groundAt(int layer, float footprint) {
  int side=textureSize(groundIndex,0).y;
  vec2 unit=clamp((vLookSt+1.0)*0.5,0.0,0.9999999);
  ivec2 tile=ivec2(unit*float(side));
  uvec2 entry=texelFetch(groundIndex,ivec3(vLookFace*side+tile.x,tile.y,layer),0).rg;
  if(entry.x==65535u) return vec3(0,255,0);
  if(entry.x==65534u) {
    if(layer==0) return vec3(float(entry.y & 1023u),255,float(entry.y >> 10u));
    return vec3(float(entry.y),255,255);
  }
  float level=float(entry.y);
  vec2 p=fract(unit*exp2(level))*128.0+2.0;
  vec4 bytes=texelFetch(groundPool,ivec3(ivec2(p),int(entry.x)),0)*255.0;
  vec2 distanceCodes=textureLod(groundPool,vec3(p/132.0,float(entry.x)),
    clamp(log2(footprint*exp2(level)+0.0001),0.0,1.0)).ba*255.0;
  return vec3(round(bytes.r)+256.0*round(bytes.g),distanceCodes.x,layer==0 ? round(bytes.a) : distanceCodes.y);
}

// Tint and grain stay in the casting. Related ecoregions share their biome's metal at world scale.
vec3 biomeTint(float b) {
  if(b<=4.0) return mix(vec3(0.48,0.86,0.67), vec3(0.76,0.9,0.66), b/4.0);
  if(b<=6.0) return vec3(0.56,0.77,0.72);
  if(b<=10.0) return mix(vec3(1.06,0.88,0.58),vec3(0.90,0.97,0.66),(b-7.0)/3.0);
  if(b==11.0) return vec3(0.79,0.89,0.97);
  if(b==12.0) return vec3(0.90,0.82,0.56);
  if(b==13.0) return vec3(1.15,0.81,0.53);
  if(b==14.0) return vec3(0.49,0.86,0.76);
  return vec3(0.89,0.92,0.94);
}
void applyGeography(inout vec3 color,inout float roughness,float land) {
  float footprint = max(length(dFdx(vLookSt)),length(dFdy(vLookSt))) * 64.0;
  if(land<0.001 || lookDebug!=0) return;
  if(groundLayers.x>0.0) {
    vec3 e=groundAt(0,footprint);
    if(e.x>0.0) {
      float grain=(fract(e.x*0.618034)-0.5)*0.21;
      float inside=smoothstep(0.0,16.0,e.y);
      vec3 tint=biomeTint(e.z)*(1.0+groundDetail*grain);
      color=mix(color,color*tint,land*groundLayers.x*mix(1.0,inside,groundDetail));
      roughness+=land*groundLayers.x*groundDetail*grain*0.25;
    }
  }
  if(groundLayers.y>0.0) {
    vec3 p=groundAt(1,footprint);
    if(p.x>0.0) {
      float rim=1.0-smoothstep(0.0,25.0,p.y);
      color=mix(color,color*vec3(0.66,0.63,0.60),land*groundLayers.y*(0.13+0.68*rim));
    }
  }
  if(groundLayers.z>0.0) {
    vec3 m=groundAt(2,footprint);
    if(m.x>0.0) {
      float spine=1.0-smoothstep(0.0,32.0,m.z);
      float edge=1.0-smoothstep(0.0,20.0,m.y);
      float cut=land*groundLayers.z*(0.10+0.6*spine+0.22*edge);
      color=mix(color,color*vec3(1.42,1.21,0.92),cut);
      roughness-=0.10*cut;
    }
  }
}
`;

export const SETTLEMENT_PARS = /* glsl */ `
uniform sampler2D inhabitedField;
uniform vec3 inhabitedLayers;
void applySettlement(inout vec3 color,inout float roughness,float land) {
  if(land<0.001 || lookDebug!=0 || dot(inhabitedLayers,vec3(1.0))==0.0) return;
  vec2 ll=lookLonLat(lookDirAt(vLookSt));
  vec2 uv=vec2((ll.x+180.0)/360.0,(90.0-ll.y)/180.0);
  vec4 value=max(texture(inhabitedField,uv)*255.0-1.0,0.0)/254.0;
  // A low density still catches the lamp. Fields and pasture carry different warm and green
  // finishes on the polish, so land use never stands in for the presence of people.
  float people=clamp(2.4*sqrt(max(value.r,value.g)),0.0,1.0)*inhabitedLayers.x;
  float crops=sqrt(value.b)*inhabitedLayers.y;
  float grazing=sqrt(value.a)*inhabitedLayers.z;
  color=mix(color,color*vec3(1.28,1.19,0.92),land*people);
  color=mix(color,color*vec3(1.36,1.03,0.68),land*crops);
  color=mix(color,color*vec3(0.68,1.13,0.77),land*grazing);
  roughness=mix(roughness,max(0.18,roughness-0.26),land*max(people,max(crops,grazing)));
}
`;
