#define MIN(a,b) ((a)<(b)?(a):(b))
#define MAX(a,b) ((a)>(b)?(a):(b))
#define Assert(x) ((void)0)
#define AssertMsg1(...) ((void)0)
#define NULL nullptr
constexpr float clamp(float x,float lo,float hi){return MIN(hi,MAX(lo,x));}
inline float abs(float v){return __builtin_fabsf(v);}
inline float fabs(float v){return abs(v);}
inline float pow(float a,float b){return __builtin_powf(a,b);}
inline float sqrt(float v){return __builtin_sqrtf(v);}
inline float Approach(float target,float value,float amount){
    return value + clamp(target-value,-amount,amount);
}
inline float SimpleSpline(float x){return x*x*(3-2*x);}
struct Setting {
    float value;
    constexpr Setting(double x):value(x){}
    constexpr float GetFloat()const{return value;}
    constexpr bool GetBool()const{return value!=0;}
};

struct Vector {
    float x=0,y=0,z=0;
    constexpr Vector()=default;
    constexpr Vector(float a,float b,float c):x(a),y(b),z(c){}
    void Init(){x=y=z=0;}
    float operator[](int i) const{return i==0?x:i==1?y:z;}
    float& operator[](int i){return i==0?x:i==1?y:z;}
    bool operator==(Vector a)const{return x==a.x&&y==a.y&&z==a.z;}
    Vector operator+(Vector a)const{return {x+a.x,y+a.y,z+a.z};}
    Vector operator-(Vector a)const{return {x-a.x,y-a.y,z-a.z};}
    Vector operator*(float a)const{return {x*a,y*a,z*a};}
    void operator*=(float a){*this=*this*a;}
    void operator-=(Vector a){*this=*this-a;}
    void operator+=(Vector a){*this=*this+a;}
    float Dot(Vector a)const{return x*a.x+y*a.y+z*a.z;}
    float LengthSqr()const{return Dot(*this);}
    float Length()const{return sqrt(LengthSqr());}
    float Length2D()const{return sqrt(x*x+y*y);}
    Vector AsVector2D()const{return {x,y,0};}
    float DistToSqr(Vector a)const{return (*this-a).LengthSqr();}
    float NormalizeInPlace(){float n=Length();if(n>0)*this*=1/n;return n;}
};
using QAngle=Vector;
inline Vector operator*(float s,Vector v){return v*s;}
inline void VectorCopy(Vector v,Vector& out){out=v;}
inline void VectorScale(Vector v,float s,Vector& out){out=v*s;}
inline float VectorLength(Vector v){return v.Length();}
inline float VectorNormalize(Vector& v){return v.NormalizeInPlace();}
inline float DotProduct(Vector a,Vector b){return a.Dot(b);}
inline void CrossProduct(Vector a,Vector b,Vector& out){
    out={a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};
}
inline void VectorAdd(Vector a,Vector b,Vector& out){out=a+b;}
inline void VectorSubtract(Vector a,Vector b,Vector& out){out=a-b;}
inline void VectorMA(Vector a,float t,Vector b,Vector& out){out=a+b*t;}
inline void AngleVectors(Vector basis,Vector* forward,Vector* right,Vector* up){
    *forward={-basis.x,-basis.y,0};
    *right={basis.y,-basis.x,0};
    *up={0,0,1};
}
constexpr Vector vec3_origin{},VEC_HULL_MIN{-16,-16,0},VEC_HULL_MAX{16,16,72};
constexpr Vector VEC_DUCK_HULL_MIN{-16,-16,0},VEC_DUCK_HULL_MAX{16,16,54};
constexpr float DIST_EPSILON=1.f/32,COORD_RESOLUTION=1.f/32;
constexpr float PLAYER_MAX_SAFE_FALL_SPEED=580;
constexpr bool g_bMovementOptimizations=true;
constexpr int FL_DUCKING=1, FL_ANIMDUCKING=2, SPEED_CROPPED_DUCK=1;
constexpr int IN_DUCK=1, IN_JUMP=2, IN_SPEED=4, IN_BULLRUSH=8;
constexpr int STATE_ACTIVE=0,MOVETYPE_WALK=1,MOVETYPE_LADDER=2,MOVETYPE_NOCLIP=3;
constexpr int OBS_MODE_ROAMING=1, WL_NotInWater=0, COLLISION_GROUP_PLAYER_MOVEMENT=0;
using CSPlayerState=int;
struct CBaseEntity {};
template<class T> using CHandle=T*;
struct CWeaponCSBase {
    float speed;
    int GetCSZoomLevel(){return 0;}
    int GetZoomLevels(){return 0;}
    float GetMaxSpeed(){return speed;}
};
struct trace_t {
    Vector endpos;
    struct { Vector normal; } plane;
    float fraction=1;
    bool startsolid=false,allsolid=false;
};
struct Mover {
    Vector origin,m_vecVelocity,m_vecViewAngles,m_outWishVel;
    float m_flForwardMove=0,m_flSideMove=0,m_flUpMove=0,m_flMaxSpeed=0,m_outStepHeight=0;
    int m_nButtons=0,m_nOldButtons=0;
    const Vector& GetAbsOrigin()const{return origin;}
    void SetAbsOrigin(Vector v){origin=v;}
};
struct Person {
    Mover* data;
    CWeaponCSBase weapon;
    CBaseEntity ground;
    bool grounded=false;
    int flags=0;
    struct {
        bool m_bDucking=false,m_bDucked=false,m_bAllowAutoMovement=true;
        float m_flLastDuckTime=-1,m_flFallVelocity=0,m_flStepSize=18;
        int m_nDuckTimeMsecs=0;
    } m_Local;
    struct {bool deadflag=false;} pl;
    float m_flStamina=0,m_flDuckAmount=0,m_flDuckSpeed=8,m_flMaxspeed=0;
    float m_flGroundAccelLinearFracLastTime=0,m_surfaceFriction=1,m_flWaterJumpTime=0;
    bool m_bIsWalking=false,m_bHasWalkMovedSinceLastJump=false;
    static constexpr bool m_duckUntilOnGround=false,m_bIsDefusing=false,m_bDuckOverride=false;
    Vector m_vecLastPositionAtFullCrouchSpeed,view;
    int GetFlags(){return flags;}
    void AddFlag(int f){flags|=f;}
    void RemoveFlag(int f){flags&=~f;}
    CBaseEntity* GetGroundEntity(){return grounded?&ground:nullptr;}
    Vector GetViewOffset(){return view;}
    void SetViewOffset(Vector v){view=v;}
    Vector GetAbsOrigin(){return data->origin;}
    Vector GetLocalVelocity(){return data->m_vecVelocity;}
    float GetStepSize(){return m_Local.m_flStepSize;}
    CWeaponCSBase* GetActiveWeapon(){return &weapon;}
    int State_Get(){return STATE_ACTIVE;}
    bool IsObserver(){return false;}
    int GetObserverMode(){return 0;}
    int GetMoveType(){return MOVETYPE_WALK;}
    float GetWaterJumpTime(){return 0;}
    int GetWaterLevel(){return WL_NotInWater;}
    Vector GetBaseVelocity(){return {};}
    void SetBaseVelocity(Vector){}
    float GetGravity(){return 1;}
    void OnJump(float){}
    void OnLand(float){}
};

struct Solid { Vector lo,hi; };
constexpr int capacity=1024;
static Solid solids[capacity];
static int count;
static void traceHull(Vector start,Vector end,float height,trace_t &result){
    const Vector delta=end-start;
    const Vector lo{MIN(start.x,end.x),MIN(start.y,end.y),MIN(start.z,end.z)};
    const Vector hi{MAX(start.x,end.x),MAX(start.y,end.y),MAX(start.z,end.z)+height};
    result={};
    result.endpos=end;
    const float eps=.0003f;
    for(int k=0;k<count;k++){
        Solid b=solids[k];
        if(hi.x<b.lo.x||lo.x>b.hi.x||hi.y<b.lo.y||lo.y>b.hi.y||hi.z<b.lo.z||lo.z>b.hi.z)continue;
        b.lo.z-=height;
        float enter=-1e10f,leave=1e10f;
        int face=-1;
        float sign=0;
        for(int j=0;j<3;j++){
            float s=start[j],d=delta[j];
            if((s<=b.lo[j]+eps&&d<=0)||(s>=b.hi[j]-eps&&d>=0)){
                leave=-1;break;
            }
            if(d==0)continue;
            float a=((d>0?b.lo[j]:b.hi[j])-s)/d;
            float z=((d>0?b.hi[j]:b.lo[j])-s)/d;
            if(a>enter){enter=a;face=j;sign=d>0?-1:1;}
            if(z<leave)leave=z;
        }
        if(leave<=0||enter>=leave||enter>=result.fraction)continue;
        if(face<0||enter*abs(delta[face]) < -eps){
            result.startsolid=true;
            result.allsolid=leave>=1;
            if(!result.allsolid)continue;
            result.fraction=0;result.endpos=start;
            return;
        }
        result.fraction=MAX(enter,0.f);
        result.plane.normal={};
        result.plane.normal[face]=sign;
        result.endpos=start+delta*result.fraction;
        result.endpos[face]=sign<0?b.lo[face]:b.hi[face];
    }
}
struct Globals {float frametime,curtime;};
struct CCSGameMovement {
    Mover move;
    Person body;
    Globals clock;
    Mover* mv=&move;
    Globals* gpGlobals=&clock;
    Person* player=&body;
    Person* m_pCSPlayer=&body;
    int m_iSpeedCropped=0;
    float landing=0;
    void CheckParameters(); void ReduceTimers(); void FullWalkMove();
    void StartGravity(); void FinishGravity(); void Friction();
    void AirAccelerate(Vector&,float,float); void Accelerate(Vector&,float,float);
    bool CanAccelerate(); void AirMove(); void WalkMove(); void StayOnGround();
    void StepMove(Vector&,trace_t&); int TryPlayerMove(Vector* =nullptr,trace_t* =nullptr);
    int ClipVelocity(Vector&,Vector&,Vector&,float);
    void OnJump(float); void OnLand(float); void PreventBunnyJumping(); bool CheckJumpButton();
    bool DuckingEnabled(); bool CanUnduck(); void FinishDuck(); void FinishUnDuck();
    float GetDuckSpeedModifier(float)const; void SetDuckedEyeOffset(float);
    void Duck(); void HandleDuckingSpeedCrop(float);
    Vector GetPlayerMins(bool){return VEC_HULL_MIN;}
    Vector GetPlayerViewOffset(bool duck){return {0,0,duck?46.f:64.f};}
    bool IsGameConsole(){return false;}
    bool CheckWater(){return false;}
    int PlayerSolidMask(){return 0;}
    void CheckVelocity(){
        for(int i=0;i<3;i++)move.m_vecVelocity[i]=clamp(move.m_vecVelocity[i],-3500.f,3500.f);
    }
    void SetGroundEntity(CBaseEntity* e){body.grounded=e!=nullptr;}
    void TracePlayerBBox(Vector a,Vector b,int,int,trace_t& t){
        traceHull(a,b,(body.flags&FL_DUCKING)?54:72,t);
    }
    void UTIL_TraceHull(Vector a,Vector b,Vector,Vector hull,int,Person*,int,trace_t* t){
        traceHull(a,b,hull.z,*t);
    }
    void CategorizePosition(){
        trace_t t;
        Vector dest=move.origin;
        dest.z-=2;
        TracePlayerBBox(move.origin,dest,0,0,t);
        body.grounded=move.m_vecVelocity.z<=0&&t.fraction<1&&t.plane.normal.z>.7;
        if(body.grounded){
            move.origin=t.endpos;
            landing=MAX(landing,body.m_Local.m_flFallVelocity);
        }
    }
    void CheckFalling(){if(landing>0)OnLand(landing);}
    void FixPlayerCrouchStuck(bool){}
    CCSGameMovement* MoveHelper(){return this;}
    void AddToTouched(trace_t& t,Vector v){
        if(t.plane.normal.z>.7f&&v.z<0)body.m_Local.m_flFallVelocity=-v.z;
    }
    void PlayerRoughLandingEffects(float){}
};
using CGameMovement=CCSGameMovement;
#include "upstream.inc"

struct Frame {
    Vector pos,velocity;
    float forward,side,sine,cosine,buttons,oldButtons,speed,time,dt;
    float grounded,amount,duckSpeed,flags,transition,ducked,lastDuck;
    float lastX,lastY,stamina,view,walking,landing;
};
static Frame state;
#define EXPORT(name) extern "C" __attribute__((export_name(name)))
EXPORT("frame") Frame* frame(){return &state;}
EXPORT("solids") Solid* level(int n){
    if(n<0||n>capacity)return nullptr;
    count=n;
    return solids;
}
EXPORT("advance") void advance(){
    CCSGameMovement controller;
    auto &p=controller.body;
    auto &mv=controller.move;
    auto &s=state;
    controller.clock={s.dt,s.time};
    p.data=&mv;
    p.weapon.speed=p.m_flMaxspeed=mv.m_flMaxSpeed=s.speed;
    mv.m_vecVelocity=s.velocity;
    mv.origin=s.pos;
    mv.m_vecViewAngles={s.sine,s.cosine,0};
    mv.m_flForwardMove=s.forward*450;
    mv.m_flSideMove=s.side*450;
    mv.m_nButtons=int(s.buttons);
    mv.m_nOldButtons=int(s.oldButtons);
    p.grounded=s.grounded!=0;
    p.m_flDuckAmount=s.amount;
    p.m_flDuckSpeed=s.duckSpeed;
    p.flags=int(s.flags);
    p.m_Local.m_bDucking=s.transition!=0;
    p.m_Local.m_bDucked=s.ducked!=0;
    p.m_Local.m_flLastDuckTime=s.lastDuck;
    p.m_Local.m_flStepSize=sv_stepsize.GetFloat();
    p.m_Local.m_flFallVelocity=MAX(0.f,-s.velocity.z);
    p.m_vecLastPositionAtFullCrouchSpeed={s.lastX,s.lastY,0};
    p.m_flStamina=s.stamina;
    p.view.z=s.view;
    controller.CheckParameters();
    controller.ReduceTimers();
    controller.Duck();
    controller.FullWalkMove();
    s.pos=mv.origin;
    s.velocity=mv.m_vecVelocity;
    s.oldButtons=float(mv.m_nOldButtons&IN_JUMP)+float(mv.m_nButtons&IN_RAWDUCK);
    s.grounded=p.grounded;
    s.amount=p.m_flDuckAmount;
    s.duckSpeed=p.m_flDuckSpeed;
    s.flags=float(p.flags);
    s.transition=p.m_Local.m_bDucking;
    s.ducked=p.m_Local.m_bDucked;
    s.lastDuck=p.m_Local.m_flLastDuckTime;
    s.lastX=p.m_vecLastPositionAtFullCrouchSpeed.x;
    s.lastY=p.m_vecLastPositionAtFullCrouchSpeed.y;
    s.stamina=p.m_flStamina;
    s.view=p.view.z;
    s.walking=p.m_bIsWalking;
    s.landing=controller.landing;
}
