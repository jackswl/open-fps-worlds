#include "station.cpp"
extern "C" int scanf(const char*,...);
extern "C" int printf(const char*,...);
int main(){
    level(2);
    solids[0]={{-10000,-10000,-40},{10000,10000,0}};
    solids[1]={{-416,-136,0},{416,-64,80}};
    state.grounded=1; state.view=64; state.cosine=1; state.speed=230;
    state.lastDuck=-1; state.duckSpeed=8; state.dt=1.f/120;
    int tick=0;
    while(scanf("%f%f%f",&state.forward,&state.side,&state.buttons)==3){
        state.time=tick++/120.;
        advance();
        const float result[]={state.pos.x,state.pos.y,state.pos.z,
             state.velocity.x,state.velocity.y,state.velocity.z,
             state.view,state.amount,state.duckSpeed,state.stamina,state.grounded,
             state.walking,state.oldButtons,state.lastDuck,state.flags};
        for(float value:result)
            printf("%.9g ",value);
        printf("\n");
    }
}
