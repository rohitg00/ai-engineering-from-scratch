import math
def split_heads(X,n_head):
    d_head = len(X[0])//n_head
    heads = []
    for _ in range(n_head):
        heads.append([])
    for i in range(len(X)):
        temp_head = []
        for j in range(len(X[0])):    
            temp_head.append(X[i][j])
            if d_head == len(temp_head):
                heads[j//d_head].append(temp_head)
                temp_head = []
    return heads

def apply_rope(x,pos,base=100000.0):
    d = len(x)
    out = []
    for i in range(d//2):
        theta = pos*base**(-2*i/d)
        cos = math.cos(theta)
        sin = math.sin(theta)
        out.append(x[2*i]*cos - x[2*i+1]*sin)
        out.append(x[2*i]*sin + x[2*i+1]*cos)
    return out
        
        

print(split_heads([[1,2,3,4,5,6],[7,8,9,10,11,12]],2))

            
            
